import unittest,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'src/kanmani_sim'))
from kanmani_sim.policy import treatment
class Policy(unittest.TestCase):
 def setUp(self):self.pred={'predictedClass':'tomato_early_blight','imageQuality':{'passed':True},'agreement':'agree','confidence':.9}
 def test_explicit_authorization(self):self.assertIsNone(treatment(self.pred,False))
 def test_valid_virtual_formula(self):self.assertEqual(treatment(self.pred,True)['totalVirtualUnits'],100)
 def test_uncertainty_rejected(self):self.pred['agreement']='discrepancy';self.assertIsNone(treatment(self.pred,True))
 def test_healthy_rejected(self):self.pred['predictedClass']='tomato_healthy';self.assertIsNone(treatment(self.pred,True))
 def test_quality_rejected(self):self.pred['imageQuality']['passed']=False;self.assertIsNone(treatment(self.pred,True))
if __name__=='__main__':unittest.main()
