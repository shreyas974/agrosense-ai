# Live verification — 3 December 2026

Gazebo Harmonic 8.15 ran the generated SDF world with four wheel joints, DiffDrive and pose feedback. The controller completed a real-time mission (approximately 107 seconds): outbound, synthetic scan, camp return, model comparison, virtual preparation, delivery, virtual dispensing and final camp return.

Recorded final pose: approximately x=-8.85 m, y=0.03 m (camp target -9,0; arrival tolerance 0.18 m). Batch=100%, dose=100%. Both model implementations returned uncalibrated synthetic scores: classical 0.95414, quantum 0.99518. These are individual sample scores, not disease-detection accuracy.

World validation: `gz sdf -k gazebo/farmland.sdf` passed. Browser TypeScript check and production build passed. Seven engine tests passed using `tsx --test tests/engine.test.ts` outside the IPC-restricted sandbox.

Gazebo's local transport required explicit GZ_IP=127.0.0.1 and GZ_PARTITION=agrosense_local. Desktop GUI started and registered its world-control and screenshot services; its startup log contained EGL warnings. The live dashboard and completed pose-feedback mission were verified. A native Gazebo screenshot was not successfully saved.

Limitations: fixed T-01 route in Gazebo; perfect simulated localization; no camera diagnosis; no chemical/fluid simulation; no QML hardware; no demonstrated quantum advantage. Browser kinematics are independent of Gazebo physics. See README for the boundaries between the two modes.
