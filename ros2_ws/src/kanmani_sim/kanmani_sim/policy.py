"""Treatment gate for inert simulation only; never supplies agricultural dosage."""
FORMULAS={'tomato_early_blight':('SIM-A',80,20),'tomato_late_blight':('SIM-B',75,25),'tomato_bacterial_spot':('SIM-C',85,15)}
def treatment(prediction,authorized):
 if not authorized:return None
 if prediction.get('predictedClass') not in FORMULAS:return None
 if not prediction.get('imageQuality',{}).get('passed'):return None
 if prediction.get('agreement')!='agree' or prediction.get('confidence',0)<.65:return None
 code,carrier,marker=FORMULAS[prediction['predictedClass']]
 return {'code':code,'carrierVirtualUnits':carrier,'inertMarkerVirtualUnits':marker,'totalVirtualUnits':carrier+marker,'simulatedOnly':True}
