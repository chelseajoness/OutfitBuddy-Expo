import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Image, 
  TouchableOpacity, 
  FlatList, 
  SafeAreaView, 
  Platform, 
  StatusBar, 
  Alert,
  ActivityIndicator,
  ScrollView
} from 'react-native';
import { db, auth } from '../firebase';
import { doc, getDoc, collection, query, where, getDocs, orderBy, setDoc, arrayUnion, arrayRemove, limit } from 'firebase/firestore';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';

const UserProfileScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { userId, username, fullName } = route.params || {};
  
  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [activeTab, setActiveTab] = useState('posts');

  useEffect(() => {
    if (userId) {
      loadUserProfile();
      loadUserPosts();
      checkFollowStatus();
    } else {
      setLoading(false);
    }
  }, [userId]);

  const loadUserProfile = async () => {
    try {
      if (!userId) return;

      console.log('UserProfileScreen - Loading profile for userId:', userId);
      console.log('UserProfileScreen - Current user auth status:', auth.currentUser ? 'Authenticated' : 'Not authenticated');
      console.log('UserProfileScreen - Current user UID:', auth.currentUser?.uid);
      
      // Test if we can read ANY documents from Firestore
      console.log('UserProfileScreen - Testing basic Firestore access...');
      try {
        const testQuery = query(collection(db, 'posts'), limit(1));
        const testSnapshot = await getDocs(testQuery);
        console.log('UserProfileScreen - Basic Firestore access test successful, can read posts collection');
      } catch (testError) {
        console.error('UserProfileScreen - Basic Firestore access test failed:', testError.code, testError.message);
      }
      
      // Try to load user document from Firestore
      const userDoc = await getDoc(doc(db, 'users', userId));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        console.log('UserProfileScreen - User profile loaded from Firestore:', userData);
        setUser(userData);
      } else {
        console.log('UserProfileScreen - User document not found, creating profile from posts and navigation params');
        
        // Try to get user info from posts first
        let userInfoFromPosts = null;
        try {
          const postsQuery = query(
            collection(db, 'posts'),
            where('userId', '==', userId),
            limit(1)
          );
          const postsSnapshot = await getDocs(postsQuery);
          if (postsSnapshot.docs.length > 0) {
            const firstPost = postsSnapshot.docs[0].data();
            userInfoFromPosts = {
              username: firstPost.username || username,
              userProfileImage: firstPost.userProfileImage || null
            };
            console.log('UserProfileScreen - Found user info from posts:', userInfoFromPosts);
          }
        } catch (postsError) {
          console.log('UserProfileScreen - Could not get user info from posts:', postsError.message);
        }
        
        // Create a user profile from available information
        const fallbackUserData = {
          uid: userId,
          username: userInfoFromPosts?.username || username || 'user',
          fullName: fullName || 'User',
          bio: 'Profile information not available',
          profilePhoto: userInfoFromPosts?.userProfileImage || null,
          followers: [],
          following: [],
          posts: []
        };
        console.log('UserProfileScreen - Using fallback data:', fallbackUserData);
        setUser(fallbackUserData);
        
        // Try to get basic stats from posts collection
        await loadBasicUserStats();
      }
    } catch (error) {
      console.error('UserProfileScreen - Error loading user profile:', error);
      console.error('UserProfileScreen - Error code:', error.code);
      console.error('UserProfileScreen - Error message:', error.message);
      console.error('UserProfileScreen - Error details:', {
        userId: userId,
        currentUser: auth.currentUser?.uid,
        errorCode: error.code,
        errorMessage: error.message
      });
      
      // Use navigation parameters as fallback
      const fallbackUserData = {
        uid: userId,
        username: username || 'user',
        fullName: fullName || 'User',
        bio: 'Profile information not available',
        profilePhoto: null,
        followers: [],
        following: [],
        posts: []
      };
      console.log('UserProfileScreen - Using fallback data due to error:', fallbackUserData);
      setUser(fallbackUserData);
    } finally {
      setLoading(false);
    }
  };

  // Function to try to get basic user stats from posts and other sources
  const loadBasicUserStats = async () => {
    try {
      console.log('UserProfileScreen - Attempting to load basic user stats from posts...');
      
      // Try to get posts to count them and get user info
      const postsQuery = query(
        collection(db, 'posts'),
        where('userId', '==', userId)
      );
      
      const postsSnapshot = await getDocs(postsQuery);
      const postsCount = postsSnapshot.docs.length;
      
      console.log('UserProfileScreen - Found posts count:', postsCount);
      
      // Try to get some basic follower/following info
      let followersCount = 0;
      let followingCount = 0;
      
      try {
        // Check if current user is following this user
        if (auth.currentUser) {
          const currentUserDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
          if (currentUserDoc.exists()) {
            const currentUserData = currentUserDoc.data();
            const following = currentUserData.following || [];
            if (following.includes(userId)) {
              setIsFollowing(true);
            }
          }
        }
        
        // Try to get some basic stats from posts
        if (postsCount > 0) {
          // Look at the first few posts to see if there are any interactions
          const recentPosts = postsSnapshot.docs.slice(0, 3);
          recentPosts.forEach(doc => {
            const postData = doc.data();
            // This is a simplified approach - in a real app you'd have better data structure
            if (postData.likes && postData.likes > 0) {
              // Could indicate followers
            }
          });
        }
        
        console.log('UserProfileScreen - Basic stats loaded - Posts:', postsCount, 'Followers:', followersCount, 'Following:', followingCount);
        
        // Update user with actual post count
        setUser(prev => ({ 
          ...prev, 
          posts: postsCount,
          followers: Array(followersCount).fill(null), // Create array of nulls for count
          following: Array(followingCount).fill(null)  // Create array of nulls for count
        }));
        
      } catch (statsError) {
        console.log('UserProfileScreen - Could not load detailed stats, using basic post count');
        // Update user with just post count
        setUser(prev => ({ ...prev, posts: postsCount }));
      }
      
    } catch (error) {
      console.error('UserProfileScreen - Error loading basic user stats:', error);
      // Keep default values if this fails
    }
  };

  const loadUserPosts = async () => {
    try {
      if (!userId) {
        setPosts([]);
        return;
      }

      console.log('UserProfileScreen - Loading posts for userId:', userId);
      console.log('UserProfileScreen - Attempting posts query...');
      
      // Try to query posts with the correct field names (same as ProfileScreen)
      const postsQuery = query(
        collection(db, 'posts'),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc')
      );
      
      console.log('UserProfileScreen - Posts query created, attempting to get docs...');
      const postsSnapshot = await getDocs(postsQuery);
      console.log('UserProfileScreen - Posts snapshot received, docs count:', postsSnapshot.docs.length);
      
      const postsData = postsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      console.log('UserProfileScreen - Posts data processed:', postsData.length, 'posts');
      if (postsData.length > 0) {
        console.log('UserProfileScreen - Sample post data:', postsData[0]);
        console.log('UserProfileScreen - Post username:', postsData[0].username);
        console.log('UserProfileScreen - Post imageUrls:', postsData[0].imageUrls);
        console.log('UserProfileScreen - Post caption:', postsData[0].caption);
      }
      
      setPosts(postsData);
      
      // Update user stats with actual post count
      if (user) {
        setUser(prev => ({ ...prev, posts: postsData.length }));
      }
      
    } catch (error) {
      console.error('UserProfileScreen - Error loading user posts:', error);
      console.error('UserProfileScreen - Posts error code:', error.code);
      console.error('UserProfileScreen - Posts error message:', error.message);
      console.error('UserProfileScreen - Posts error details:', {
        userId: userId,
        currentUser: auth.currentUser?.uid,
        errorCode: error.code,
        errorMessage: error.message
      });
      
      // If there's a permission error, try a different approach (same as ProfileScreen)
      if (error.code === 'permission-denied') {
        console.log('UserProfileScreen - Permission denied, trying to query without orderBy...');
        try {
          const simpleQuery = query(
            collection(db, 'posts'),
            where('userId', '==', userId)
          );
          
          console.log('UserProfileScreen - Simple query created, attempting to get docs...');
          const simpleSnapshot = await getDocs(simpleQuery);
          const simplePostsData = simpleSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));
          
          console.log('UserProfileScreen - Simple query successful, posts found:', simplePostsData.length);
          setPosts(simplePostsData);
          
          // Update user stats with actual post count
          if (user) {
            setUser(prev => ({ ...prev, posts: simplePostsData.length }));
          }
          
        } catch (simpleError) {
          console.error('UserProfileScreen - Simple query also failed:', simpleError);
          console.error('UserProfileScreen - Simple query error code:', simpleError.code);
          console.error('UserProfileScreen - Simple query error message:', simpleError.message);
          setPosts([]);
        }
      } else {
        setPosts([]);
      }
    }
  };

  const checkFollowStatus = async () => {
    try {
      if (!auth.currentUser || !userId) return;
      
      const currentUserDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (currentUserDoc.exists()) {
        const following = currentUserDoc.data().following || [];
        setIsFollowing(following.includes(userId));
      }
    } catch (error) {
      console.error('UserProfileScreen - Error checking follow status:', error);
      setIsFollowing(false);
    }
  };

  const handleFollow = async () => {
    try {
      if (!auth.currentUser || !userId) return;
      
      const currentUserRef = doc(db, 'users', auth.currentUser.uid);
      const targetUserRef = doc(db, 'users', userId);
      
      if (isFollowing) {
        // Unfollow
        await setDoc(currentUserRef, {
          following: arrayRemove(userId)
        }, { merge: true });
        
        await setDoc(targetUserRef, {
          followers: arrayRemove(auth.currentUser.uid)
        }, { merge: true });
        
        setIsFollowing(false);
        Alert.alert('Unfollowed', `You are no longer following ${user?.username || username}`);
      } else {
        // Follow
        await setDoc(currentUserRef, {
          following: arrayUnion(userId)
        }, { merge: true });
        
        await setDoc(targetUserRef, {
          followers: arrayUnion(auth.currentUser.uid)
        }, { merge: true });
        
        setIsFollowing(true);
        Alert.alert('Followed', `You are now following ${user?.username || username}!`);
      }
    } catch (error) {
      console.error('UserProfileScreen - Error following/unfollowing:', error);
      Alert.alert('Error', 'Failed to update follow status. Please try again.');
    }
  };

  const handlePostPress = (post) => {
    if (!auth.currentUser) {
      Alert.alert('Error', 'You must be logged in to view posts');
      return;
    }
    navigation.navigate('PostDetail', { post: JSON.stringify(post) });
  };

  const handleFollowers = () => {
    navigation.navigate('Followers', { userId: userId, username: user?.username || username });
  };

  const handleFollowing = () => {
    navigation.navigate('Following', { userId: userId, username: user?.username || username });
  };

  const handlePosts = () => {
    navigation.navigate('UserPosts', { userId: userId, username: user?.username || username });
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

        <View style={styles.actionButtonsContainer}>
          <TouchableOpacity 
            style={[styles.followButton, isFollowing && styles.followingButton]} 
            onPress={handleFollow}
          >
            <Text style={[styles.followButtonText, isFollowing && styles.followingButtonText]}>
              {isFollowing ? 'Following' : 'Follow'}
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.shareProfileButton}>
            <Ionicons name="share-outline" size={20} color="#BC8F8F" />
            <Text style={styles.shareProfileText}>Share</Text>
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

  if (!userId) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>No user selected</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerButton}>
            <Ionicons name="arrow-back" size={24} style={styles.headerIcon} />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>Profile</Text>
            <Text style={styles.headerSubtitle}>{user?.username || username}</Text>
          </View>
          <View style={styles.headerButton} />
        </View>

        <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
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
  headerButton: {
    padding: 5,
  },
  headerIcon: {
    color: '#fff',
  },
  headerTitleContainer: {
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    color: '#666',
    fontSize: 12,
  },
  scrollContainer: {
    flex: 1,
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  profileImageContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 15,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileImage: {
    width: '100%',
    height: '100%',
    borderRadius: 30,
  },
  profileImagePlaceholder: {
    width: '100%',
    height: '100%',
    borderRadius: 30,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userInfoContainer: {
    flex: 1,
  },
  displayName: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 3,
  },
  username: {
    color: '#666',
    fontSize: 14,
    marginBottom: 10,
  },
  bio: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 10,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  location: {
    color: '#BC8F8F',
    fontSize: 12,
    marginLeft: 5,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 15,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 3,
  },
  statLabel: {
    color: '#666',
    fontSize: 12,
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 15,
    paddingHorizontal: 10,
  },
  followButton: {
    backgroundColor: '#BC8F8F',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 18,
    alignSelf: 'flex-start',
  },
  followingButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#666',
  },
  followButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  followingButtonText: {
    color: '#666',
  },
  shareProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#333',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 18,
  },
  shareProfileText: {
    color: '#BC8F8F',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 5,
  },
  tabContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  tab: {
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#BC8F8F',
  },
  tabOverlay: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 15,
  },
  activeTabOverlay: {
    backgroundColor: '#BC8F8F',
  },
  tabText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '600',
  },
  activeTabText: {
    color: '#fff',
  },
  postsContainer: {
    paddingHorizontal: 15,
    paddingBottom: 20,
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
    marginBottom: 6,
  },
  postCaption: {
    color: '#fff',
    fontSize: 12,
    lineHeight: 16,
    paddingHorizontal: 2,
  },
  emptyPostsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyPostsText: {
    color: '#666',
    fontSize: 16,
  },
  eventsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  comingSoonText: {
    color: '#666',
    fontSize: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    fontSize: 16,
    marginTop: 10,
  },
});

export default UserProfileScreen;
