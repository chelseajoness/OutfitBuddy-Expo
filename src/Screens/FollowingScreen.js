import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Image, SafeAreaView, Platform, StatusBar, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { db, auth } from '../firebase';
import { doc, getDoc, collection, query, where, getDocs, setDoc, arrayRemove } from 'firebase/firestore';

const FollowingScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { userId, username } = route.params;
  
  const [following, setFollowing] = useState([]);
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
    fetchFollowing();
  }, [userId]);

  const fetchFollowing = async () => {
    try {
      setLoading(true);
      
      // Get user data to find following
      const userDoc = await getDoc(doc(db, 'users', userId));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        setUserData(userData);
        
        // Load real following users from the user's following array
        if (userData.following && userData.following.length > 0) {
          console.log('Loading following for user:', userId, 'Following count:', userData.following.length);
          
          // Fetch each following user's data
          const followingData = [];
          for (const followingId of userData.following) {
            try {
              const followingDoc = await getDoc(doc(db, 'users', followingId));
              if (followingDoc.exists()) {
                const followingUserData = followingDoc.data();
                followingData.push({
                  id: followingId,
                  username: followingUserData.username || 'user',
                  fullName: followingUserData.fullName || 'User',
                  profilePhoto: followingUserData.profilePhoto || null,
                  isFollowing: true // These are people the user is following
                });
              }
            } catch (error) {
              console.error('Error fetching following user data for ID:', followingId, error);
              
              // Fallback: Create basic user data from ID when permissions fail
              if (error.code === 'permission-denied') {
                // Check if we have known user data for this ID
                if (knownUsers[followingId]) {
                  const knownUser = knownUsers[followingId];
                  followingData.push({
                    id: followingId,
                    username: knownUser.username,
                    fullName: knownUser.fullName,
                    profilePhoto: null,
                    isFollowing: true,
                    isFallback: true
                  });
                  console.log('Added known user data for ID:', followingId, 'Username:', knownUser.username);
                } else {
                  // Create a generic username from the ID
                  const shortId = followingId.slice(0, 6);
                  const friendlyUsername = `user_${shortId}`;
                  const friendlyName = `User ${shortId}`;
                  
                  followingData.push({
                    id: followingId,
                    username: friendlyUsername,
                    fullName: friendlyName,
                    profilePhoto: null,
                    isFollowing: true,
                    isFallback: true
                  });
                  console.log('Added generic fallback data for ID:', followingId, 'Username:', friendlyUsername);
                }
              }
            }
          }
          
          setFollowing(followingData);
          console.log('Following loaded:', followingData.length);
        } else {
          console.log('No following found for user:', userId);
          setFollowing([]);
        }
      } else {
        console.log('User document not found');
        setFollowing([]);
      }
    } catch (error) {
      console.error('Error fetching following:', error);
      setFollowing([]);
    } finally {
      setLoading(false);
    }
  };

  const handleUnfollow = async (followingId) => {
    try {
      if (!auth.currentUser) {
        console.log('User not authenticated');
        return;
      }

      const currentUserRef = doc(db, 'users', auth.currentUser.uid);
      const targetUserRef = doc(db, 'users', followingId);
      
      // Remove from following list
      await setDoc(currentUserRef, {
        following: arrayRemove(followingId)
      }, { merge: true });
      
      // Remove from target user's followers
      await setDoc(targetUserRef, {
        followers: arrayRemove(auth.currentUser.uid)
      }, { merge: true });
      
      // Update local state
      setFollowing(prev => prev.filter(user => user.id !== followingId));
      
      console.log('Unfollowed user:', followingId);
    } catch (error) {
      console.error('Error unfollowing user:', error);
      Alert.alert('Error', 'Failed to unfollow user. Please try again.');
    }
  };

  const handleUserPress = (user) => {
    // Navigate back to main tabs since ProfileScreen is in the tab navigator
    navigation.navigate('MainTabs');
  };

  const renderFollowing = ({ item }) => (
    <View style={styles.followingItem}>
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
        style={styles.unfollowButton}
        onPress={() => handleUnfollow(item.id)}
      >
        <Text style={styles.unfollowButtonText}>Unfollow</Text>
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#BC8F8F" />
          <Text style={styles.loadingText}>Loading following...</Text>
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
        <Text style={styles.headerTitle}>Following</Text>
        <View style={styles.headerSpacer} />
      </View>
      
      <View style={styles.userInfoHeader}>
        <Text style={styles.userInfoText}>
          {username} is following ({following.length})
        </Text>
      </View>
      
      <FlatList
        data={following}
        keyExtractor={(item) => item.id}
        renderItem={renderFollowing}
        style={styles.followingList}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={64} color="#666" />
            <Text style={styles.emptyTitle}>Not following anyone yet</Text>
            <Text style={styles.emptySubtitle}>
              When {username} follows people, they'll appear here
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
  followingList: {
    flex: 1,
  },
  followingItem: {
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
  unfollowButton: {
    backgroundColor: 'transparent',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#666',
  },
  unfollowButtonText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '600',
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

export default FollowingScreen;
