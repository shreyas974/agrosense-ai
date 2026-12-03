"""Synthetic feature experiment only. No real crop-disease diagnostic validity."""
import json, time
from pathlib import Path
import numpy as np
from scipy.optimize import minimize
rng=np.random.default_rng(42)
x=rng.uniform(0,1,(320,4)); y=((1.6*x[:,0]+x[:,1]+0.7*x[:,2]-0.8*x[:,3]+rng.normal(0,.16,320))>1.2).astype(float)
train=np.arange(220); valid=np.arange(220,270); test=np.arange(270,320)
def sigmoid(z): return 1/(1+np.exp(-np.clip(z,-30,30)))
def circuit(x,theta):
 s=np.zeros((len(x),16));s[:,0]=1
 def ry(q,a):
  nonlocal s
  a=np.broadcast_to(a,(len(x),)); c=np.cos(a/2); d=np.sin(a/2)
  for i in range(16):
   if i&(1<<q):continue
   j=i|(1<<q);u=s[:,i].copy();v=s[:,j].copy();s[:,i]=c*u-d*v;s[:,j]=d*u+c*v
 for q in range(4):ry(q,x[:,q]*np.pi)
 for layer in range(2):
  for q in range(4):ry(q,theta[layer*4+q])
  for q in range(3):
   perm=np.array([i^(1<<(q+1)) if i&(1<<q) else i for i in range(16)])
   s=s[:,perm]
 return np.column_stack([np.sum(s*s*np.array([1 if not i&(1<<q) else -1 for i in range(16)]),axis=1) for q in range(4)])
def predict(p,x,quantum):
 f=circuit(x,p[:8]) if quantum else x
 return sigmoid(f@p[-5:-1]+p[-1])
def fit(quantum):
 p=rng.normal(0,.1,13 if quantum else 5)
 def loss(p):
  pred=predict(p,x[train],quantum)
  return -np.mean(y[train]*np.log(pred+1e-8)+(1-y[train])*np.log(1-pred+1e-8))+.001*np.sum(p[-5:-1]**2)
 start=time.perf_counter();r=minimize(loss,p,method='L-BFGS-B',options={'maxiter':120});elapsed=time.perf_counter()-start
 pred=predict(r.x,x[test],quantum)>=.5;truth=y[test].astype(bool)
 tp=int(sum(pred&truth));fp=int(sum(pred&~truth));fn=int(sum(~pred&truth));tn=int(sum(~pred&~truth))
 f1a=2*tp/max(1,2*tp+fp+fn);f1b=2*tn/max(1,2*tn+fp+fn)
 return {'parameters':r.x.tolist(),'accuracy':float(np.mean(pred==truth)),'macroF1':(f1a+f1b)/2,'confusionMatrix':[[tn,fp],[fn,tp]],'trainingSeconds':elapsed,'converged':bool(r.success)}
result={'version':'synthetic-v1','provenance':'synthetic features; not real leaf images','seed':42,'samples':320,'trainSamples':220,'validationSamples':50,'testSamples':50,'features':['spotCoverage','yellowing','textureDamage','greenness'],'classical':fit(False),'quantum':fit(True)}
out=Path(__file__).resolve().parents[1]/'src/simulation/models.json';out.write_text(json.dumps(result,indent=2));print(json.dumps(result,indent=2))
