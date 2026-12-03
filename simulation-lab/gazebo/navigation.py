"""2D occupancy planning: known crop keep-outs plus observed LiDAR endpoints.
Uses simulator pose for localization; this is NOT SLAM.
"""
import heapq,math
RES=.25;RADIUS=.78
BOUNDS=(-14,14,-8.5,8.5)
RECTS=[(-12.5,-9.5,-3,-1),(-7.95,-7.15,-.85,.85)]+[(-4.5,8.5,-5+r*3.2-.55,-5+r*3.2+.55) for r in range(4)]
def cell(p):return (round(p[0]/RES),round(p[1]/RES))
def point(c):return (c[0]*RES,c[1]*RES)
def blocked(p,hits):
 x,y=p
 if not BOUNDS[0]+RADIUS<x<BOUNDS[1]-RADIUS or not BOUNDS[2]+RADIUS<y<BOUNDS[3]-RADIUS:return True
 for a,b,c,d in RECTS:
  if math.hypot(max(a-x,0,x-b),max(c-y,0,y-d))<RADIUS:return True
 return any(math.hypot(x-hx,y-hy)<RADIUS for hx,hy in hits)
def plan(start,goal,hits):
 a,b=cell(start),cell(goal);queue=[(0,a)];cost={a:0};parent={};closed=set()
 while queue:
  _,u=heapq.heappop(queue)
  if u in closed:continue
  closed.add(u)
  if u==b:
   path=[]
   while u!=a:path.append(point(u));u=parent[u]
   return list(reversed(path))
  for dx,dy in [(1,0),(-1,0),(0,1),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1)]:
   v=(u[0]+dx,u[1]+dy)
   if blocked(point(v),hits):continue
   if dx and dy and (blocked(point((u[0]+dx,u[1])),hits) or blocked(point((u[0],u[1]+dy)),hits)):continue
   g=cost[u]+math.hypot(dx,dy)
   if g<cost.get(v,1e9):cost[v]=g;parent[v]=u;heapq.heappush(queue,(g+math.dist(v,b),v))
 raise RuntimeError('No collision-free route; operator review required')
