from setuptools import setup
from glob import glob
setup(name='kanmani_sim',version='0.1.0',packages=['kanmani_sim'],data_files=[('share/ament_index/resource_index/packages',['resource/kanmani_sim']),('share/kanmani_sim',['package.xml']),('share/kanmani_sim/launch',glob('launch/*.py')),('share/kanmani_sim/config',glob('config/*'))],install_requires=['setuptools'],entry_points={'console_scripts':['transport = kanmani_sim.transport:main','mission = kanmani_sim.mission:main']})
