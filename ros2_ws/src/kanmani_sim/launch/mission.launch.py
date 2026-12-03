import os
from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument,IncludeLaunchDescription,SetEnvironmentVariable,ExecuteProcess
from launch.conditions import IfCondition
from launch.launch_description_sources import PythonLaunchDescriptionSource
from launch.substitutions import LaunchConfiguration
from launch_ros.actions import Node
from ament_index_python.packages import get_package_share_directory

def generate_launch_description():
 share=get_package_share_directory('kanmani_sim');nav=get_package_share_directory('nav2_bringup');params=os.path.join(share,'config','nav2.yaml')
 return LaunchDescription([
  DeclareLaunchArgument('world'),DeclareLaunchArgument('rviz',default_value='true'),DeclareLaunchArgument('allow_virtual_treatment',default_value='false'),DeclareLaunchArgument('sample_id',default_value=''),
  SetEnvironmentVariable('GZ_IP','127.0.0.1'),SetEnvironmentVariable('GZ_PARTITION','kanmani_ros2'),
  ExecuteProcess(cmd=['gz','sim','-s','-r',LaunchConfiguration('world')],output='screen'),
  ExecuteProcess(cmd=['gz','sim','-g'],output='screen'),
  Node(package='kanmani_sim',executable='transport',parameters=[{'use_sim_time':True}],output='screen'),
  Node(package='nav2_map_server',executable='map_server',name='map_server',parameters=[{'use_sim_time':True,'yaml_filename':os.path.join(share,'config','farm.yaml')}]),
  Node(package='nav2_lifecycle_manager',executable='lifecycle_manager',name='map_lifecycle',parameters=[{'use_sim_time':True,'autostart':True,'node_names':['map_server']}]),
  IncludeLaunchDescription(PythonLaunchDescriptionSource(os.path.join(nav,'launch','navigation_launch.py')),launch_arguments={'use_sim_time':'true','params_file':params,'autostart':'true','use_composition':'False'}.items()),
  Node(package='kanmani_sim',executable='mission',parameters=[{'use_sim_time':True,'allow_virtual_treatment':LaunchConfiguration('allow_virtual_treatment'),'sample_id':LaunchConfiguration('sample_id')}],output='screen'),
  Node(package='rviz2',executable='rviz2',arguments=['-d',os.path.join(nav,'rviz','nav2_default_view.rviz')],parameters=[{'use_sim_time':True}],condition=IfCondition(LaunchConfiguration('rviz')))
 ])
