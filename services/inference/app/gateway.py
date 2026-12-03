"""Restricted public gateway: Firebase ID tokens, bounded routes, operator-only rover commands.
The inference engine and Gazebo controller remain loopback-only. No filesystem or arbitrary URL proxy.
"""
import asyncio
import json
import os
import re
import time
from collections import defaultdict, deque
import httpx
from fastapi import FastAPI, Request, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware
from google.oauth2 import id_token
from google.auth.transport.requests import Request as GoogleRequest
import websockets

PROJECT = os.environ.get('FIREBASE_PROJECT_ID', 'neurobots-hub-7274')
UPSTREAM = 'http://127.0.0.1:8000'
OPERATORS = set(filter(None, os.environ.get('KANMANI_OPERATOR_EMAILS', '').lower().split(',')))
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(CORSMiddleware, allow_origins=os.environ.get('KANMANI_WEB_ORIGINS','http://localhost:5173,http://127.0.0.1:5173').split(','), allow_methods=['GET','POST','OPTIONS'],allow_headers=['Authorization','Content-Type'])
PUBLIC = {'health','api/health','v1/training-metrics','v1/metrics'}
GETS = PUBLIC | {'v1/samples','v1/bridge/state','v1/gazebo/camera.jpg'}
POSTS = {'v1/predict','api/predict/disease','api/predict/crop','api/predict/soil','api/predict/yield','api/kanmani/chat','v1/kanmani/report','v1/kanmani/audio','api/speak','api/voice/config','api/mission/start','api/mission/stop','api/mission/return-camp'}
limits = defaultdict(deque)

def verify(token):
    try:
        claims=id_token.verify_firebase_token(token, GoogleRequest(), audience=PROJECT)
        if claims.get('iss') != 'https://securetoken.google.com/'+PROJECT or not claims.get('sub'):
            raise ValueError('Invalid issuer')
        return claims
    except Exception as exc:
        raise HTTPException(401,'Sign in with Firebase to access the research API.') from exc

def operator(claims):
    if not claims.get('email_verified') or claims.get('email','').lower() not in OPERATORS:
        raise HTTPException(403,'Rover control requires an approved, verified operator account.')

def rate_limit(uid):
    now=time.monotonic();q=limits[uid]
    while q and q[0]<now-60:q.popleft()
    if len(q)>=45:raise HTTPException(429,'Request limit reached. Try again in one minute.')
    q.append(now)
    if len(limits)>2000:
        for key in list(limits):
            if not limits[key] or limits[key][-1]<now-60:del limits[key]

@app.api_route('/{path:path}',methods=['GET','POST'])
async def proxy(path:str,request:Request):
    sample_image=bool(re.fullmatch(r'v1/samples/[A-Za-z0-9_-]+/image',path))
    if request.method=='GET' and path not in GETS and not sample_image:raise HTTPException(404)
    if request.method=='POST' and path not in POSTS:raise HTTPException(404)
    claims={}
    # Camera and public dataset images contain simulation / public benchmark pixels only.
    public_image=request.method=='GET' and (sample_image or path=='v1/gazebo/camera.jpg')
    if path not in PUBLIC and not public_image:
        bearer=request.headers.get('authorization','')
        if not bearer.startswith('Bearer '):raise HTTPException(401,'Sign in first.')
        claims=await asyncio.to_thread(verify,bearer[7:])
        if request.method=='POST':rate_limit(claims['sub'])
        if path.startswith('api/mission/') or path=='api/voice/config':operator(claims)
    chunks=[];size=0
    async for chunk in request.stream():
        size+=len(chunk)
        if size>8*1024*1024:raise HTTPException(413,'Upload exceeds 8 MB.')
        chunks.append(chunk)
    headers={'Content-Type':request.headers.get('content-type','application/json')}
    if os.environ.get('INFERENCE_API_TOKEN'):headers['Authorization']='Bearer '+os.environ['INFERENCE_API_TOKEN']
    try:
        async with httpx.AsyncClient(timeout=40) as client:
            response=await client.request(request.method,UPSTREAM+'/'+path,params=request.query_params,content=b''.join(chunks),headers=headers)
        return Response(response.content,status_code=response.status_code,media_type=response.headers.get('content-type','application/json'),headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
    except httpx.RequestError as exc:raise HTTPException(503,'Local simulation service is unavailable.') from exc

@app.websocket('/ws/kanmani')
async def bridge(ws:WebSocket):
    await ws.accept()
    try:
        first=await asyncio.wait_for(ws.receive_json(),timeout=8)
        if first.get('type')!='auth':await ws.close(code=4401);return
        claims=await asyncio.to_thread(verify,first.get('token',''))
        async with websockets.connect('ws://127.0.0.1:8000/ws/kanmani',max_size=8*1024*1024) as upstream:
            async def receive():
                while True:
                    message=await ws.receive_json();rate_limit(claims['sub'])
                    if message.get('type') in ['gazebo_command','confirm_treatment','set_voice']:
                        try:operator(claims)
                        except HTTPException:
                            await ws.send_json({'type':'error','detail':'Rover commands require an approved operator.'});continue
                    # Read-only telemetry stream. Other actions go through validated HTTP routes.
                    if message.get('type')=='gazebo_command':await upstream.send(json.dumps(message))
            async def send():
                async for message in upstream:await ws.send_text(message)
            tasks=[asyncio.create_task(receive()),asyncio.create_task(send())]
            try:
                done,_=await asyncio.wait(tasks,return_when=asyncio.FIRST_COMPLETED,timeout=max(0,claims['exp']-time.time()))
                for task in done:task.result()
            finally:
                for task in tasks:task.cancel()
                await asyncio.gather(*tasks,return_exceptions=True)
    except (HTTPException,ValueError,asyncio.TimeoutError):
        await ws.close(code=4401)
    except (WebSocketDisconnect,websockets.ConnectionClosed):pass
    except OSError:await ws.close(code=1013)
