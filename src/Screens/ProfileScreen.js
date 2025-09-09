import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, FlatList, SafeAreaView, Platform, StatusBar, Alert, ScrollView, RefreshControl } from 'react-native';
import { db, auth } from '../firebase';
import { doc, getDoc, collection, query, where, getDocs, updateDoc, arrayUnion, arrayRemove, addDoc, serverTimestamp, orderBy, setDoc, onSnapshot } from 'firebase/firestore';
import { Ionicons, Feather, AntDesign } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';

const ProfileScreen = () => {
  const navigation = useNavigation();
  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('posts');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let profileUnsubscribe = null;
    let postsUnsubscribe = null;

    // Listen for authentication state changes
    const authUnsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        console.log('User authenticated:', user.uid);
        try {
          profileUnsubscribe = await loadUserProfile();
          postsUnsubscribe = await loadUserPosts();
        } catch (error) {
          console.error('Error setting up listeners:', error);
          setLoading(false);
        }
      } else {
        console.log('User not authenticated');
        setUser(null);
        setPosts([]);
        setLoading(false);
      }
    });

    // Add a timeout to prevent infinite loading
    const loadingTimeout = setTimeout(() => {
      if (loading) {
        console.log('Loading timeout reached, setting loading to false');
        setLoading(false);
      }
    }, 10000); // 10 second timeout

    return () => {
      authUnsubscribe();
      if (profileUnsubscribe) profileUnsubscribe();
      if (postsUnsubscribe) postsUnsubscribe();
      clearTimeout(loadingTimeout);
    };
  }, [loading]);

  // Refresh data when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      console.log('ProfileScreen focused, refreshing data...');
      loadUserProfile();
      loadUserPosts();
    }, [])
  );

  const onRefresh = useCallback(async () => {
    console.log('Manual refresh triggered...');
    setRefreshing(true);
    try {
      // Force reload both profile and posts
      const profileUnsub = await loadUserProfile();
      const postsUnsub = await loadUserPosts();
      
      // Clean up the temporary listeners
      if (profileUnsub) profileUnsub();
      if (postsUnsub) postsUnsub();
      
      // Wait a bit for the refresh to complete
      setTimeout(() => {
        setRefreshing(false);
      }, 1000);
    } catch (error) {
      console.error('Error during refresh:', error);
      setRefreshing(false);
    }
  }, []);

  const loadUserProfile = async () => {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        console.log('No authenticated user');
        setLoading(false);
        return;
      }

      // Set up real-time listener for user profile
      const userDocRef = doc(db, 'users', currentUser.uid);
      const unsubscribe = onSnapshot(userDocRef, (doc) => {
        if (doc.exists()) {
          const userData = doc.data();
          console.log('User profile updated in real-time:', userData);
          setUser(userData);
        } else {
          console.log('User document not found, creating default profile');
          // Create default user profile if document doesn't exist
          const defaultUserData = {
            uid: currentUser.uid,
            email: currentUser.email,
            fullName: currentUser.displayName || currentUser.email?.split('@')[0] || 'User',
            username: currentUser.email?.split('@')[0] || 'user',
            bio: 'Welcome to OutfitBuddy! Update your profile to get started.',
            location: '',
            profilePhoto: null,
            followers: [],
            following: [],
            posts: [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          };
          
          // Actually create the document in Firestore
          try {
            setDoc(userDocRef, defaultUserData);
            console.log('Default user profile created in Firestore');
            setUser(defaultUserData);
          } catch (error) {
            console.error('Error creating default profile:', error);
            // Fallback to local state if Firestore creation fails
            setUser(defaultUserData);
          }
        }
      }, (error) => {
        console.error('Error listening to user profile:', error);
        setLoading(false);
      });

      // Store unsubscribe function for cleanup
      return unsubscribe;
    } catch (error) {
      console.error('Error loading user profile:', error);
      setLoading(false);
    }
  };

  const loadUserPosts = async () => {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        console.log('No authenticated user for posts');
        setPosts([]);
        return;
      }

      console.log('Loading posts for user:', currentUser.uid);
      
      // Set up real-time listener for user posts
      const postsQuery = query(
        collection(db, 'posts'),
        where('userId', '==', currentUser.uid),
        orderBy('createdAt', 'desc')
      );
      
      const unsubscribe = onSnapshot(postsQuery, (snapshot) => {
        const postsData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        
        console.log('Posts updated in real-time:', postsData.length, 'posts');
        setPosts(postsData);
      }, (error) => {
        console.error('Error listening to posts:', error);
        
        // If there's a permission error, try a different approach
        if (error.code === 'permission-denied') {
          console.log('Permission denied, trying to query without orderBy...');
          const simpleQuery = query(
            collection(db, 'posts'),
            where('userId', '==', currentUser.uid)
          );
          
          onSnapshot(simpleQuery, (simpleSnapshot) => {
            const simplePostsData = simpleSnapshot.docs.map(doc => ({
              id: doc.id,
              ...doc.data()
            }));
            
            console.log('Simple query successful, posts found:', simplePostsData.length);
            setPosts(simplePostsData);
          }, (simpleError) => {
            console.error('Simple query also failed:', simpleError);
            setPosts([]);
          });
        } else {
          setPosts([]);
        }
      });

      return unsubscribe;
    } catch (error) {
      console.error('Error setting up posts listener:', error);
      setPosts([]);
    }
  };



  const handleSettings = () => {
    if (!auth.currentUser) {
      Alert.alert('Error', 'You must be logged in to access settings');
      return;
    }
    navigation.navigate('Settings');
  };



  const handlePostPress = (post) => {
    if (!auth.currentUser) {
      Alert.alert('Error', 'You must be logged in to view posts');
      return;
    }
    navigation.navigate('PostDetail', { post: JSON.stringify(post) });
  };

  const handleFollowers = () => {
    navigation.navigate('Followers', { userId: auth.currentUser.uid, username: user?.username || 'User' });
  };

  const handleFollowing = () => {
    navigation.navigate('Following', { userId: auth.currentUser.uid, username: user?.username || 'User' });
  };

  const handlePosts = () => {
    // Navigate to dedicated posts screen
    navigation.navigate('UserPosts', { userId: auth.currentUser.uid, username: user?.username || 'User' });
  };

  const renderProfileInfo = () => {
    if (!user) return null;

    return (
      <View style={styles.profileSection}>
        <View style={styles.profileImageContainer}>
          {user.profilePhoto ? (
            <Image source={{ uri: user.profilePhoto }} style={styles.profileImage} />
          ) : (
            <View style={styles.profileImagePlaceholder}>
              <Ionicons name="person" size={40} color="#BC8F8F" />
            </View>
          )}
        </View>
        
        <View style={styles.userInfoContainer}>
          <Text style={styles.displayName}>{user.fullName || user.username || 'User Name'}</Text>
          <Text style={styles.username}>@{user.username || 'username'}</Text>
          
          {user.bio && user.bio.trim() !== '' && (
            <Text style={styles.bio}>{user.bio}</Text>
          )}
          
          {user.location && (
            <View style={styles.locationContainer}>
              <Ionicons name="location-outline" size={16} color="#BC8F8F" />
              <Text style={styles.location}>{user.location}</Text>
            </View>
          )}
        </View>
        
        <View style={styles.statsContainer}>
          <TouchableOpacity style={styles.statItem} onPress={handleFollowers}>
            <Text style={styles.statNumber}>
              {Array.isArray(user.followers) ? user.followers.length : (user.followers || 0)}
            </Text>
            <Text style={styles.statLabel}>Followers</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.statItem} onPress={handleFollowing}>
            <Text style={styles.statNumber}>
              {Array.isArray(user.following) ? user.following.length : (user.following || 0)}
            </Text>
            <Text style={styles.statLabel}>Following</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.statItem} onPress={handlePosts}>
            <Text style={styles.statNumber}>{posts.length}</Text>
            <Text style={styles.statLabel}>Posts</Text>
          </TouchableOpacity>
        </View>


      </View>
    );
  };

  const renderPosts = () => {
    if (posts.length === 0) {
      return (
        <View style={styles.emptyPostsContainer}>
          <Text style={styles.emptyPostsText}>No posts yet</Text>
        </View>
      );
    }

    return (
      <View style={styles.postsContainer}>
        <View style={styles.postsGrid}>
          {posts.map((post) => (
            <TouchableOpacity 
              key={post.id} 
              style={styles.postItem} 
              onPress={() => handlePostPress(post)}
            >
              <Image 
                source={{ uri: post.imageUrls?.[0] }} 
                style={styles.postImage}
                defaultSource={require('../assets/default-avatar.png')}
              />
              {post.caption && (
                <Text style={styles.postCaption} numberOfLines={2}>
                  {post.caption}
                </Text>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  const renderEvents = () => {
    return (
      <View style={styles.eventsContainer}>
        <Text style={styles.comingSoonText}>Events coming soon!</Text>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (!auth.currentUser) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Please log in to view your profile</Text>
        <TouchableOpacity style={styles.loginButton} onPress={() => navigation.navigate('Login')}>
          <Text style={styles.loginButtonText}>Go to Login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleSettings} style={styles.headerButton}>
            <Ionicons name="settings-outline" size={24} style={styles.headerIcon} />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>Profile</Text>
          </View>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView 
          style={styles.scrollContainer} 
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#BC8F8F"
              colors={["#BC8F8F"]}
            />
          }
        >
          {renderProfileInfo()}

          <View style={styles.tabContainer}>
            <TouchableOpacity 
              style={[styles.tab, activeTab === 'posts' && styles.activeTab]} 
              onPress={() => setActiveTab('posts')}
            >
              <View style={[styles.tabOverlay, activeTab === 'posts' && styles.activeTabOverlay]}>
                <Text style={[styles.tabText, activeTab === 'posts' && styles.activeTabText]}>Posts</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.tab, activeTab === 'events' && styles.activeTab]} 
              onPress={() => setActiveTab('events')}
            >
              <View style={[styles.tabOverlay, activeTab === 'events' && styles.activeTabOverlay]}>
                <Text style={[styles.tabText, activeTab === 'events' && styles.activeTabText]}>Events</Text>
              </View>
            </TouchableOpacity>
          </View>

          {activeTab === 'posts' ? renderPosts() : renderEvents()}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0d0d0d',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  container: {
    flex: 1,
    backgroundColor: '#0d0d0d',
  },
  contentContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    backgroundColor: '#0d0d0d',
    marginTop: Platform.OS === 'android' ? 10 : 0,
  },
  headerButton: {
    padding: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(188, 143, 143, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(188, 143, 143, 0.3)',
  },
  headerSpacer: {
    width: 44, // Same width as the settings button for perfect centering
  },
  headerIcon: {
    fontSize: 24,
    color: '#BC8F8F',
  },

  headerTitleContainer: {
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  headerSubtitle: {
    color: '#BC8F8F',
    fontSize: 14,
    marginTop: 2,
    textAlign: 'center',
  },
  profileSection: {
    padding: 15,
    paddingBottom: 20,
  },
  profileImageContainer: {
    alignItems: 'center',
    marginBottom: 15,
  },
  profileImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: '#BC8F8F',
  },
  profileImagePlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#BC8F8F',
  },

  userInfoContainer: {
    alignItems: 'center',
    marginBottom: 15,
  },
  displayName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 5,
  },
  username: {
    fontSize: 16,
    color: '#BC8F8F',
    marginBottom: 8,
  },
  bio: {
    fontSize: 14,
    color: '#fff',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 10,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  location: {
    fontSize: 14,
    color: '#BC8F8F',
    marginLeft: 5,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 15,
    borderTopWidth: 1,
    borderTopColor: '#333',
    marginBottom: 15,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 5,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
  },
  bioSection: {
    marginBottom: 15,
  },

  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 15,
    marginBottom: 20,
  },
  tab: {
    flex: 1,
    marginHorizontal: 5,
  },
  activeTab: {
    backgroundColor: '#BC8F8F',
  },
  tabOverlay: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: '#333',
    alignItems: 'center',
  },
  activeTabOverlay: {
    backgroundColor: '#BC8F8F',
  },
  tabText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  activeTabText: {
    color: '#fff',
  },
  postsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  postItem: {
    width: '48%',
    marginBottom: 15,
  },
  postImage: {
    width: '100%',
    height: 150,
    borderRadius: 8,
  },
  text: {
    color: '#fff',
    fontSize: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#999',
    fontSize: 16,
  },
  loginButton: {
    backgroundColor: '#BC8F8F',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 25,
    marginTop: 20,
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyPostsContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyPostsText: {
    color: '#999',
    fontSize: 16,
    textAlign: 'center',
  },
  eventsContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  comingSoonText: {
    color: '#999',
    fontSize: 16,
    textAlign: 'center',
  },
  scrollContainer: {
    flex: 1,
  },
  postCaption: {
    color: '#fff',
    fontSize: 12,
    marginTop: 5,
    textAlign: 'center',
  },
  postsContainer: {
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
});

export default ProfileScreen;
