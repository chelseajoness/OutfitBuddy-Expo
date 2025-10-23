
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';


import LoginScreen from './src/Screens/LoginScreen';
import SignupScreen from './src/Screens/SignupScreen';
import HomeScreen from './src/Screens/HomeScreen';
import EventsScreen from './src/Screens/EventsScreen';
import SearchScreen from './src/Screens/SearchScreen';
import ProfileScreen from './src/Screens/ProfileScreen';
import UploadScreen from './src/Screens/UploadScreen';
import EditProfileScreen from './src/Screens/EditProfileScreen';
import SettingsScreen from './src/Screens/SettingsScreen';
import PostDetailScreen from './src/Screens/PostDetailScreen';
import CommentsScreen from './src/Screens/CommentsScreen';
import AddEventScreen from './src/Screens/AddEventScreen';
import EventDetailsScreen from './src/Screens/EventDetailsScreen';
import AllEventsScreen from './src/Screens/AllEventsScreen';
import AllYourEventsScreen from './src/Screens/AllYourEventsScreen';
import AllFriendsEventsScreen from './src/Screens/AllFriendsEventsScreen';
import OccasionPostsScreen from './src/Screens/OccasionPostsScreen';
import TeamPostsScreen from './src/Screens/TeamPostsScreen';
import AllOccasionsScreen from './src/Screens/AllOccasionsScreen';
import AddPostScreen from './src/Screens/AddPostScreen';
import EditPostScreen from './src/Screens/EditPostScreen';
import VisualSearchScreen from './src/Screens/VisualSearchScreen';
import NotificationsScreen from './src/Screens/NotificationsScreen';
import ChatScreen from './src/Screens/ChatScreen';
import FollowersScreen from './src/Screens/FollowersScreen';
import FollowingScreen from './src/Screens/FollowingScreen';
import UserPostsScreen from './src/Screens/UserPostsScreen';
import UserProfileScreen from './src/Screens/UserProfileScreen';
import AddTeamScreen from './src/Screens/AddTeamScreen';
import LocalEventsScreen from './src/Screens/LocalEventsScreen';
import SavedPostsScreen from './src/Screens/SavedPostsScreen';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();


function MainTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;

          if (route.name === 'Home') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'Events') {
            iconName = focused ? 'calendar' : 'calendar-outline';
          } else if (route.name === 'Search') {
            iconName = focused ? 'search' : 'search-outline';
          } else if (route.name === 'Profile') {
            iconName = focused ? 'person' : 'person-outline';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#BC8F8F',
        tabBarInactiveTintColor: '#999',
        tabBarStyle: {
          backgroundColor: '#0d0d0d',
          borderTopWidth: 1,
          borderTopColor: '#333',
          paddingBottom: 8,
          paddingTop: 8,
          height: 70,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '500',
          marginTop: 2,
        },
        headerShown: false,
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Events" component={EventsScreen} />
      <Tab.Screen name="Search" component={SearchScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}


function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
      <Stack.Screen name="MainTabs" component={MainTabNavigator} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="PostDetail" component={PostDetailScreen} />
      <Stack.Screen name="Comments" component={CommentsScreen} />
      <Stack.Screen name="Upload" component={UploadScreen} />
      <Stack.Screen name="AddEvent" component={AddEventScreen} />
      <Stack.Screen name="EventDetails" component={EventDetailsScreen} />
      <Stack.Screen name="AllEvents" component={AllEventsScreen} />
      <Stack.Screen name="AllYourEvents" component={AllYourEventsScreen} />
      <Stack.Screen name="AllFriendsEvents" component={AllFriendsEventsScreen} />
      <Stack.Screen name="OccasionPosts" component={OccasionPostsScreen} />
      <Stack.Screen name="TeamPosts" component={TeamPostsScreen} />
      <Stack.Screen name="AddTeam" component={AddTeamScreen} />
      <Stack.Screen name="LocalEvents" component={LocalEventsScreen} />
      <Stack.Screen name="AllOccasions" component={AllOccasionsScreen} />
      <Stack.Screen name="AddPost" component={AddPostScreen} />
      <Stack.Screen name="EditPost" component={EditPostScreen} />
      <Stack.Screen name="VisualSearch" component={VisualSearchScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="Chat" component={ChatScreen} />
      <Stack.Screen name="ChatDetail" component={ChatScreen} />
      <Stack.Screen name="ChatRoom" component={ChatScreen} />
      <Stack.Screen name="Followers" component={FollowersScreen} />
      <Stack.Screen name="Following" component={FollowingScreen} />
      <Stack.Screen name="UserPosts" component={UserPostsScreen} />
      <Stack.Screen name="UserProfile" component={UserProfileScreen} />
      <Stack.Screen name="SavedPosts" component={SavedPostsScreen} />
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <NavigationContainer>
      <StatusBar style="auto" />
      <AuthStack />
    </NavigationContainer>
  );
}
