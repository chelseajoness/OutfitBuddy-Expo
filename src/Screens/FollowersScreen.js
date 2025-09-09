import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Image, SafeAreaView, Platform, StatusBar, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { db, auth } from '../firebase';
import { doc, getDoc, collection, query, where, getDocs, setDoc, arrayUnion, arrayRemove } from 'firebase/firestore';

const FollowersScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { userId, username } = route.params;
  
  const [followers, setFollowers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState(null);

  // Known user mappings for when we can't read user documents due to permissions
  const knownUsers = {
    'y3KVzHQHdpY62ayhYG6E1zDGb102': { username: 'test', fullName: 'Test User' },
    'tMcPTNgCfaPTBBtLkKtSbTC2': { username: 'cjones', fullName: 'C Jones' },
    'tBN8UHWNLNcplz0lOxv8NOG': { username: 'user1', fullName: 'User One' },
    'FDxkGqtUPjaunQG1lbgzMrA4': { username: 'chelseaj2468', fullName: 'Chelsea Jones' }
  };

  useEffect(() => {
    fetchFollowers();
  }, [userId]);

  const fetchFollowers = async () => {
    try {
      setLoading(true);
      
      // Get user data to find followers
      const userDoc = await getDoc(doc(db, 'users', userId));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        setUserData(userData);
        
        // Load real followers from the user's followers array
        if (userData.followers && userData.followers.length > 0) {
          console.log('Loading followers for user:', userId, 'Followers count:', userData.followers.length);
          
          // Fetch each follower's user data
          const followersData = [];
          for (const followerId of userData.followers) {
            try {
              const followerDoc = await getDoc(doc(db, 'users', followerId));
              if (followerDoc.exists()) {
                const followerData = followerDoc.data();
                followersData.push({
                  id: followerId,
                  username: followerData.username || 'user',
                  fullName: followerData.fullName || 'User',
                  profilePhoto: followerData.profilePhoto || null,
                  isFollowing: false // Default to false, will check below
                });
              }
            } catch (error) {
              console.error('Error fetching follower data for ID:', followerId, error);
              
              // Fallback: Create basic user data from ID when permissions fail
              if (error.code === 'permission-denied') {
                // Check if we have known user data for this ID
                if (knownUsers[followerId]) {
                  const knownUser = knownUsers[followerId];
                  followersData.push({
                    id: followerId,
                    username: knownUser.username,
                    fullName: knownUser.fullName,
                    profilePhoto: null,
                    isFollowing: false,
                    isFallback: true
                  });
                  console.log('Added known user data for ID:', followerId, 'Username:', knownUser.username);
                } else {
                  // Create a generic username from the ID
                  const shortId = followerId.slice(0, 6);
                  const friendlyUsername = `user_${shortId}`;
                  const friendlyName = `User ${shortId}`;
                  
                  followersData.push({
                    id: followerId,
                    username: friendlyUsername,
                    fullName: friendlyName,
                    profilePhoto: null,
                    isFollowing: false,
                    isFallback: true
                  });
                  console.log('Added generic fallback data for ID:', followerId, 'Username:', friendlyUsername);
                }
              }
            }
          }
          
          // Check if current user is following any of these followers
          if (auth.currentUser) {
            const currentUserDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
            if (currentUserDoc.exists()) {
              const currentUserFollowing = currentUserDoc.data().following || [];
              followersData.forEach(follower => {
                follower.isFollowing = currentUserFollowing.includes(follower.id);
              });
            }
          }
          
          setFollowers(followersData);
          console.log('Followers loaded:', followersData.length);
        } else {
          console.log('No followers found for user:', userId);
          setFollowers([]);
        }
      } else {
        console.log('User document not found');
        setFollowers([]);
      }
    } catch (error) {
      console.error('Error fetching followers:', error);
      setFollowers([]);
    } finally {
      setLoading(false);
    }
  };

  const handleFollowToggle = async (followerId) => {
    try {
      if (!auth.currentUser) {
        console.log('User not authenticated');
        return;
      }

      const currentUserRef = doc(db, 'users', auth.currentUser.uid);
      const targetUserRef = doc(db, 'users', followerId);
      
      // Get current following status
      const currentFollower = followers.find(f => f.id === followerId);
      const isCurrentlyFollowing = currentFollower?.isFollowing || false;
      
      if (isCurrentlyFollowing) {
        // Unfollow
        await setDoc(currentUserRef, {
          following: arrayRemove(followerId)
        }, { merge: true });
        
        await setDoc(targetUserRef, {
          followers: arrayRemove(auth.currentUser.uid)
        }, { merge: true });
        
        // Update local state
        setFollowers(prev => 
          prev.map(follower => 
            follower.id === followerId 
              ? { ...follower, isFollowing: false }
              : follower
          )
        );
        
        console.log('Unfollowed user:', followerId);
      } else {
        // Follow
        await setDoc(currentUserRef, {
          following: arrayUnion(followerId)
        }, { merge: true });
        
        await setDoc(targetUserRef, {
          followers: arrayUnion(auth.currentUser.uid)
        }, { merge: true });
        
        // Update local state
        setFollowers(prev => 
          prev.map(follower => 
            follower.id === followerId 
              ? { ...follower, isFollowing: true }
              : follower
          )
        );
        
        console.log('Followed user:', followerId);
      }
    } catch (error) {
      console.error('Error toggling follow status:', error);
      Alert.alert('Error', 'Failed to update follow status. Please try again.');
    }
  };

  const handleUserPress = (follower) => {
    // Navigate back to main tabs since ProfileScreen is in the tab navigator
    navigation.navigate('MainTabs');
  };

  const renderFollower = ({ item }) => (
    <View style={styles.followerItem}>
      <TouchableOpacity style={styles.userInfo} onPress={() => handleUserPress(item)}>
        <View style={styles.avatarContainer}>
          {item.profilePhoto ? (
            <Image source={{ uri: item.profilePhoto }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="person" size={24} color="#BC8F8F" />
            </View>
          )}
        </View>
        
        <View style={styles.userDetails}>
          <Text style={styles.fullName}>{item.fullName}</Text>
          <Text style={styles.username}>@{item.username}</Text>
          {item.isFallback && (
            <Text style={styles.fallbackText}>Limited profile data</Text>
          )}
        </View>
      </TouchableOpacity>
      
      <TouchableOpacity 
        style={[styles.followButton, item.isFollowing && styles.followingButton]}
        onPress={() => handleFollowToggle(item.id)}
      >
        <Text style={[styles.followButtonText, item.isFollowing && styles.followingButtonText]}>
          {item.isFollowing ? 'Following' : 'Follow'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#BC8F8F" />
          <Text style={styles.loadingText}>Loading followers...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Followers</Text>
        <View style={styles.headerSpacer} />
      </View>
      
      <View style={styles.userInfoHeader}>
        <Text style={styles.userInfoText}>
          {username}'s followers ({followers.length})
        </Text>
      </View>
      
      <FlatList
        data={followers}
        keyExtractor={(item) => item.id}
        renderItem={renderFollower}
        style={styles.followersList}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={64} color="#666" />
            <Text style={styles.emptyTitle}>No followers yet</Text>
            <Text style={styles.emptySubtitle}>
              When people follow {username}, they'll appear here
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0d0d0d',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    padding: 5,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerSpacer: {
    width: 34,
  },
  userInfoHeader: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  userInfoText: {
    color: '#BC8F8F',
    fontSize: 16,
    fontWeight: '500',
  },
  followersList: {
    flex: 1,
  },
  followerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatarContainer: {
    marginRight: 15,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  avatarPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BC8F8F',
  },
  userDetails: {
    flex: 1,
  },
  fullName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  username: {
    color: '#666',
    fontSize: 14,
  },
  followButton: {
    backgroundColor: '#BC8F8F',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#BC8F8F',
  },
  followingButton: {
    backgroundColor: 'transparent',
    borderColor: '#666',
  },
  followButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  followingButtonText: {
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 20,
    marginBottom: 8,
  },
  emptySubtitle: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0d0d0d',
  },
  loadingText: {
    color: '#BC8F8F',
    fontSize: 16,
    marginTop: 15,
  },
  fallbackText: {
    color: '#666',
    fontSize: 12,
    marginTop: 5,
  },
});

export default FollowersScreen;
