
import React, { useEffect, useState, useRef, useCallback, useLayoutEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Image,
  TouchableOpacity,
  SafeAreaView,
  Platform,
  StatusBar,
  Alert,
  ActivityIndicator,
  Dimensions,
  Animated,
  TouchableWithoutFeedback,
  Linking,
  ActionSheetIOS,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { db, auth } from '../firebase';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  updateDoc, 
  doc, 
  getDoc, 
  serverTimestamp, 
  addDoc,
  where,
  getDocs,
  setDoc
} from 'firebase/firestore';
import { useNavigation } from '@react-navigation/native';
import { format } from 'date-fns';

export default function HomeScreen() {
const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
  const CARD_WIDTH = screenWidth * 0.9;
  const CARD_HEIGHT = screenWidth * 1.2;
  const SWIPE_THRESHOLD = 120;
const CARD_TOP_MARGIN = screenHeight * 0.02;

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const swipeAnim = useRef(new Animated.Value(0)).current;
  const [currentImageIndices, setCurrentImageIndices] = useState({});
  const [showLinksForPost, setShowLinksForPost] = useState({});
  const [userInteractions, setUserInteractions] = useState({
    likedPosts: new Set(),
    dislikedPosts: new Set(),
    savedPosts: new Set(),
  });

  // Animation values
  const flipAnim = useRef(new Animated.Value(0)).current;
  const [touchStart, setTouchStart] = useState(0);
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const [likes, setLikes] = useState({});
  const [dislikes, setDislikes] = useState({});
  const [bookmarks, setBookmarks] = useState({});

  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const [isAnimating, setIsAnimating] = useState(false);

  const [activeTab, setActiveTab] = useState('friends'); // Add segment control state

  // Add state for option selections
  const [selectedOptions, setSelectedOptions] = useState({});
  const [optionAnimations, setOptionAnimations] = useState({});
  const [pulseAnimations, setPulseAnimations] = useState({});
  const [initializationAttempted, setInitializationAttempted] = useState(false);
  const [followingUsers, setFollowingUsers] = useState([]);
  const [filteredPosts, setFilteredPosts] = useState([]);
  const [showHeaders, setShowHeaders] = useState({});

  const navigation = useNavigation();

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        await Promise.all([
          fetchPosts(),
          fetchUserInteractions()
        ]);
      } catch (error) {
        console.error('Error loading data:', error);
        setError('Failed to load content');
      } finally {
      setLoading(false);
      }
    };

    loadData();
  }, []);

  useEffect(() => {
    if (!auth.currentUser) return;
    
    const fetchInteractionStates = async () => {
      try {
        const userRef = doc(db, 'users', auth.currentUser.uid);
        const userDoc = await getDoc(userRef);
        const userData = userDoc.data() || {};
        
        setLikes(userData.likes || {});
        setDislikes(userData.dislikes || {});
        setBookmarks(userData.bookmarks || {});
      } catch (error) {
        console.error('Error fetching interaction states:', error);
      }
    };

    fetchInteractionStates();
  }, []);

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, 'notifications'),
      where('toUser', '==', auth.currentUser.uid),
      where('read', '==', false)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setUnreadNotifications(snapshot.docs.length);
    });

    return () => unsubscribe();
  }, []);

  // Load user interactions and option selections when component mounts
  useEffect(() => {
    if (auth.currentUser && posts.length > 0) {
      fetchUserInteractions();
      loadUserOptionSelections();
      fetchFollowingUsers();
    }
  }, [auth.currentUser, posts.length]);

  // Filter posts when tab changes, posts change, or following users are loaded
  useEffect(() => {
    if (posts.length > 0 && followingUsers.length >= 0) {
      filterPostsByTab();
    }
  }, [posts, followingUsers, activeTab]);



  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  // Refresh following users when component focuses
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      if (auth.currentUser) {
        fetchFollowingUsers();
      }
    });

    return unsubscribe;
  }, [navigation, auth.currentUser]);

  const fetchPosts = async () => {
    try {
      const q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'));
      const unsubscribe = onSnapshot(q, (querySnapshot) => {
        const fetchedPosts = querySnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        setPosts(fetchedPosts);
        setLoading(false);
        
        // Initialize headers to be visible by default
        const initialHeaders = {};
        fetchedPosts.forEach(post => {
          initialHeaders[post.id] = true;
        });
        setShowHeaders(initialHeaders);
        
        // Initialize option fields for posts and load user selections
        if (auth.currentUser) {
          // Load user's option selections only
          loadUserOptionSelections();
        }
      }, (error) => {
        console.error('Error fetching posts:', error);
        setError('Failed to load posts');
        setLoading(false);
      });

      return unsubscribe;
    } catch (error) {
      console.error('Error in fetchPosts:', error);
      setError('Failed to load posts');
      setLoading(false);
    }
  };

  const fetchUserInteractions = async () => {
    try {
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      const userData = userDoc.data();
      setUserInteractions({
        likedPosts: new Set(userData.likedPosts || []),
        dislikedPosts: new Set(userData.dislikedPosts || []),
        savedPosts: new Set(userData.savedPosts || []),
      });
    } catch (error) {
      console.error('Error fetching user interactions:', error);
    }
  };

  // Load user's option selections for posts
  const loadUserOptionSelections = async () => {
    if (!auth.currentUser) return;
    
    try {
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      const userData = userDoc.data();
      
      // Check which options the user has selected
      const userSelections = {};
      posts.forEach(post => {
        if (post.option1SelectedBy?.includes(auth.currentUser.uid)) {
          userSelections[post.id] = 'option1';
        } else if (post.option2SelectedBy?.includes(auth.currentUser.uid)) {
          userSelections[post.id] = 'option2';
        }
      });
      
      setSelectedOptions(userSelections);
    } catch (error) {
      console.error('Error loading user option selections:', error);
    }
  };

  // Test function to check if basic Firebase operations work
  const testFirebaseConnection = async () => {
    if (!auth.currentUser) {
      console.log('No authenticated user for Firebase test');
      return false;
    }
    
    try {
      console.log('Testing Firebase connection...');
      const testDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      console.log('Firebase read test successful:', testDoc.exists());
      return testDoc.exists();
    } catch (error) {
      console.error('Firebase connection test failed:', error);
      return false;
    }
  };

  // Fetch current user's following list
  const fetchFollowingUsers = async () => {
    if (!auth.currentUser) return;
    
    try {
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        const following = userData.following || [];
        setFollowingUsers(following);
      } else {
        const defaultUserData = {
          uid: auth.currentUser.uid,
          email: auth.currentUser.email,
          username: auth.currentUser.displayName || 'user',
          fullName: auth.currentUser.displayName || 'User',
          bio: '',
          profilePhoto: null,
          followers: [],
          following: [],
          posts: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };
        await setDoc(doc(db, 'users', auth.currentUser.uid), defaultUserData);
        setFollowingUsers([]);
      }
    } catch (error) {
      console.error('Error fetching following users:', error);
      setFollowingUsers([]);
    }
  };

  const clearInvalidFollows = async () => {
    if (!auth.currentUser) return;
    
    try {
      console.log('Clearing invalid follow data...');
      
      // Get current user document
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        const following = userData.following || [];
        
        // Filter out invalid user IDs (anything that's not a proper Firebase UID)
        // Firebase UIDs are typically 28 characters long and don't contain underscores
        const validFollowing = following.filter(userId => 
          userId && userId.length >= 28 && userId.includes('_') === false
        );
        
        if (validFollowing.length !== following.length) {
          console.log('Found invalid follow IDs, cleaning up...');
          console.log('Before cleanup:', following);
          console.log('After cleanup:', validFollowing);
          
          // Update the user document with clean following array
          await updateDoc(doc(db, 'users', auth.currentUser.uid), {
            following: validFollowing
          });
          
          // Update local state
          setFollowingUsers(validFollowing);
          console.log('Follow data cleaned up successfully');
          
          // Trigger post filtering after following users are updated
          setTimeout(() => {
            filterPostsByTab();
          }, 100);
        } else {
          console.log('All follow IDs are valid');
        }
      }
    } catch (error) {
      console.error('Error cleaning up follow data:', error);
    }
  };

  // Filter posts based on active tab
  const filterPostsByTab = () => {
    if (activeTab === 'friends') {
      // Only show posts from users you're following
      if (!followingUsers || followingUsers.length === 0) {
        setFilteredPosts([]);
        return;
      }
      
      const friendsPosts = posts.filter(post => {
        return followingUsers.includes(post.userId);
      });
      
      setFilteredPosts(friendsPosts);
    } else {
      // Show all posts for popular tab
      setFilteredPosts(posts);
    }
  };

  // Handle tab change
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setCurrentIndex(0); // Reset to first post when changing tabs
  };

  // Simple flag to prevent any initialization attempts
  const SKIP_INITIALIZATION = true;

  // Fallback option selection that works without database updates
  const handleOptionFallback = (postId, optionType) => {
    const currentSelection = selectedOptions[postId];
    
    // If user already selected this option, deselect it
    if (currentSelection === optionType) {
      setSelectedOptions(prev => {
        const newSelections = { ...prev };
        delete newSelections[postId];
        return newSelections;
      });
      return;
    }
    
    // Select the new option (automatically deselects the other one)
    setSelectedOptions(prev => {
      const newState = { ...prev, [postId]: optionType };
      console.log('Fallback: Setting selectedOptions:', newState);
      return newState;
    });
    
    // Add animation feedback
    setOptionAnimations(prev => ({
        ...prev,
      [postId]: { [optionType]: true }
      }));
    
    // Add pulse animation
    setPulseAnimations(prev => ({
        ...prev,
      [postId]: { [optionType]: true }
    }));
    
    // Reset animation after delay
    setTimeout(() => {
      setOptionAnimations(prev => ({
        ...prev,
        [postId]: { [optionType]: false }
      }));
      setPulseAnimations(prev => ({
        ...prev,
        [postId]: { [optionType]: false }
      }));
    }, 200);
    
    console.log(`${optionType} selected locally for post:`, postId);
  };

  // Debug function to check follow status
  const debugFollowStatus = async () => {
    if (!auth.currentUser) return;
    
    try {
      console.log('=== DEBUG FOLLOW STATUS ===');
      console.log('Current user UID:', auth.currentUser.uid);
      
      // Check current user's following list
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        console.log('Current user data:', userData);
        console.log('Following array:', userData.following);
        console.log('Following array length:', userData.following?.length || 0);
        
        // Check each followed user
        if (userData.following && userData.following.length > 0) {
          console.log('Checking followed users...');
          for (const followedUserId of userData.following) {
            console.log('Checking followed user ID:', followedUserId);
            
            // Check if this user has posts
            const postsQuery = query(
              collection(db, 'posts'),
              where('userId', '==', followedUserId)
            );
            const postsSnapshot = await getDocs(postsQuery);
            console.log(`User ${followedUserId} has ${postsSnapshot.docs.length} posts`);
            
            if (postsSnapshot.docs.length > 0) {
              const firstPost = postsSnapshot.docs[0].data();
              console.log(`Sample post from ${followedUserId}:`, {
                id: postsSnapshot.docs[0].id,
                username: firstPost.username,
                caption: firstPost.caption
              });
            }
          }
        }
      } else {
        console.log('Current user document not found');
      }
      
      // Check all posts to see which users have posts
      console.log('=== CHECKING ALL POSTS ===');
      const allPostsQuery = query(collection(db, 'posts'));
      const allPostsSnapshot = await getDocs(allPostsQuery);
      console.log('Total posts in database:', allPostsSnapshot.docs.length);
      
      const userPostCounts = {};
      allPostsSnapshot.docs.forEach(doc => {
        const postData = doc.data();
        const userId = postData.userId;
        userPostCounts[userId] = (userPostCounts[userId] || 0) + 1;
      });
      
      console.log('Posts per user:', userPostCounts);
      console.log('=== END DEBUG ===');
      
    } catch (error) {
      console.error('Error in debug follow status:', error);
    }
  };

  const handleAction = async (type, postId, commentText = '') => {
    if (!auth.currentUser) {
      Alert.alert('Sign in required', 'Please sign in to interact with posts');
      return;
    }

    const userId = auth.currentUser.uid;
    const postRef = doc(db, 'posts', postId);
    const userRef = doc(db, 'users', userId);

    try {
      const postDoc = await getDoc(postRef);
      if (!postDoc.exists()) {
        console.error('Post not found');
        return;
      }
      const postData = postDoc.data();

      const userDoc = await getDoc(userRef);
      const userData = userDoc.data();

      console.log('Creating notification for postUserId:', postData.userId, 'currentUserId:', userId);

      switch(type) {
        case 'likes':
          const newLikeState = !likes[postId];
      setLikes(prev => ({
        ...prev,
            [postId]: newLikeState
          }));

          if (newLikeState) {
            console.log('Creating like notification');
            await addDoc(collection(db, 'notifications'), {
              type: 'like',
              fromUser: userId,
              fromUserName: userData.username || 'Anonymous',
              fromUserProfilePic: userData.profilePicture || null,
              toUser: postData.userId,
              postId: postId,
              postImage: postData.imageUrls?.[0] || null,
              createdAt: serverTimestamp(),
              read: false
            });
            console.log('Like notification created successfully');
          }

          await Promise.all([
            updateDoc(postRef, {
              likeCount: newLikeState ? (postData.likeCount || 0) + 1 : Math.max(0, (postData.likeCount || 0) - 1),
              likedBy: newLikeState ? [...(postData.likedBy || []), userId] : (postData.likedBy || []).filter(id => id !== userId)
            }),
            updateDoc(userRef, {
              likes: newLikeState ? [...(userData.likes || []), postId] : (userData.likes || []).filter(id => id !== postId)
            })
          ]);
          break;

        case 'dislikes':
          const newDislikeState = !dislikes[postId];
          setDislikes(prev => ({
            ...prev,
            [postId]: newDislikeState
          }));

          if (newDislikeState) {
            console.log('Creating dislike notification');
            await addDoc(collection(db, 'notifications'), {
              type: 'dislike',
              fromUser: userId,
              fromUserName: userData.username || 'Anonymous',
              fromUserProfilePic: userData.profilePicture || null,
              toUser: postData.userId,
              postId: postId,
              postImage: postData.imageUrls?.[0] || null,
              createdAt: serverTimestamp(),
              read: false
            });
            console.log('Dislike notification created successfully');
          }

          await Promise.all([
            updateDoc(postRef, {
              dislikeCount: newDislikeState ? (postData.dislikeCount || 0) + 1 : Math.max(0, (postData.dislikeCount || 0) - 1),
              dislikedBy: newDislikeState ? [...(postData.dislikedBy || []), userId] : (postData.dislikedBy || []).filter(id => id !== userId)
            }),
            updateDoc(userRef, {
              dislikes: newDislikeState ? [...(userData.dislikes || []), postId] : (userData.dislikes || []).filter(id => id !== postId)
            })
          ]);
          break;

        case 'comments':
          try {
            console.log('Navigating to comments for post:', postId);
            // Pass the post data that was already fetched
            const postForComments = {
              id: postId,
              userId: postData.userId,
              caption: postData.caption,
              imageUrls: postData.imageUrls
            };
            navigation.navigate('Comments', { post: postForComments });
          } catch (navError) {
            console.error('Error navigating to comments:', navError);
            Alert.alert('Navigation Error', 'Unable to open comments. Please try again.');
          }
          break;

        case 'share':
          // Handle share functionality
          try {
            await Share.share({
              message: `Check out this post: ${postData.caption || 'Amazing content!'}`,
              title: 'Shared from OutfitBuddy'
            });
            
            // Create share notification
            console.log('Creating share notification');
            await addDoc(collection(db, 'notifications'), {
              type: 'share',
              fromUser: userId,
              fromUserName: userData.username || 'Anonymous',
              fromUserProfilePic: userData.profilePicture || null,
              toUser: postData.userId,
              postId: postId,
              postImage: postData.imageUrls?.[0] || null,
              createdAt: serverTimestamp(),
              read: false
            });
            console.log('Share notification created successfully');
          } catch (error) {
            console.error('Error sharing:', error);
          }
          break;

        case 'bookmarks':
          const newBookmarkState = !bookmarks[postId];
      setBookmarks(prev => ({
        ...prev,
            [postId]: newBookmarkState
          }));

          if (newBookmarkState) {
            console.log('Creating bookmark notification');
            await addDoc(collection(db, 'notifications'), {
              type: 'bookmark',
              fromUser: userId,
              fromUserName: userData.username || 'Anonymous',
              fromUserProfilePic: userData.profilePicture || null,
              toUser: postData.userId,
              postId: postId,
              postImage: postData.imageUrls?.[0] || null,
              createdAt: serverTimestamp(),
              read: false
            });
            console.log('Bookmark notification created successfully');
          }

          await updateDoc(userRef, {
            bookmarks: newBookmarkState ? [...(userData.bookmarks || []), postId] : (userData.bookmarks || []).filter(id => id !== postId)
          });
          break;
      }
    } catch (error) {
      console.error('Error in handleAction:', error);
      
      // Provide specific error messages based on error type
      if (error.code === 'permission-denied') {
        Alert.alert(
          'Permission Error', 
          'Unable to perform this action. Please check your connection and try again.',
          [{ text: 'OK' }]
        );
      } else if (error.code === 'unauthenticated') {
        Alert.alert(
          'Authentication Required', 
          'Please sign in to perform this action.',
          [{ text: 'OK' }]
        );
      } else {
        Alert.alert('Error', 'Failed to process action. Please try again.');
      }
    }
  };

  const handleTouchStart = (event) => {
    setTouchStart(event.nativeEvent.pageX);
    rotateAnim.setValue(0);
    scaleAnim.setValue(1);
  };

  const resetAnimations = useCallback(() => {
    swipeAnim.setValue(0);
    rotateAnim.setValue(0);
    scaleAnim.setValue(1);
    setIsAnimating(false);
  }, []);

  const handleSwipe = useCallback((direction) => {
    if (isAnimating) return;
    
    const nextIndex = direction === 'left' ? currentIndex + 1 : currentIndex - 1;
    
    if (nextIndex < 0 || nextIndex >= filteredPosts.length) return;
    
    setIsAnimating(true);
    
    const animations = [
      Animated.timing(swipeAnim, {
        toValue: direction === 'left' ? -screenWidth : screenWidth,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(rotateAnim, {
        toValue: direction === 'left' ? -180 : 180,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 0.8,
        duration: 400,
        useNativeDriver: true,
      })
    ];

    Animated.parallel(animations).start(() => {
      setCurrentIndex(nextIndex);
      resetAnimations();
    });
  }, [currentIndex, isAnimating, filteredPosts.length, swipeAnim, rotateAnim, scaleAnim, screenWidth]);

  const handleTouchEnd = useCallback((event) => {
    const touchEnd = event.nativeEvent.pageX;
    const swipeDistance = touchStart - touchEnd;
    const minSwipeDistance = 50;

    if (Math.abs(swipeDistance) > minSwipeDistance) {
      if (swipeDistance > 0 && currentIndex < filteredPosts.length - 1) {
        handleSwipe('left');
      } else if (swipeDistance < 0 && currentIndex > 0) {
        handleSwipe('right');
      }
    } else {
      Animated.parallel([
        Animated.spring(swipeAnim, {
          toValue: 0,
          useNativeDriver: true,
        }),
        Animated.spring(rotateAnim, {
          toValue: 0,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
        })
      ]).start(() => {
        setIsAnimating(false);
      });
    }
  }, [touchStart, currentIndex, filteredPosts.length, handleSwipe]);

  const handleImageTap = useCallback((postId, totalImages) => (event) => {
    const { locationX } = event.nativeEvent;
    setCurrentImageIndices(prevIndices => {
      const currentIndex = prevIndices[postId] || 0;
      if (locationX > CARD_WIDTH / 2) {
        return { ...prevIndices, [postId]: (currentIndex + 1) % totalImages };
      } else {
        return { ...prevIndices, [postId]: (currentIndex - 1 + totalImages) % totalImages };
      }
    });
  }, []);

  const toggleLinksVisibility = (postId) => {
    setShowLinksForPost(prev => ({
      ...prev,
      [postId]: !prev[postId]
    }));
  };

  const toggleHeaderVisibility = (postId) => {
    setShowHeaders(prev => ({
      ...prev,
      [postId]: !prev[postId]
    }));
  };

  const handleLinkPress = async (url) => {
    const supported = await Linking.canOpenURL(url);

    if (supported) {
      await Linking.openURL(url);
    } else {
      Alert.alert(
        "Cannot open this link",
        "The link you're trying to open is not supported on this device.",
        [{ text: "OK" }]
      );
    }
  };

  const handleOptionsPress = (post) => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Cancel', 'Edit Post', 'Delete Post'],
          cancelButtonIndex: 0,
          destructiveButtonIndex: 2,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) {
            navigation.navigate('EditPost', { post });
          } else if (buttonIndex === 2) {
            console.log('Delete post');
          }
        }
      );
    } else {
      navigation.navigate('EditPost', { post });
    }
  };

  // Enhanced option button handlers
  const handleOption1Press = async (post) => {
    console.log('handleOption1Press called for post:', post.id);
    
    if (!auth.currentUser) {
      console.log('No authenticated user');
      Alert.alert('Sign in required', 'Please sign in to interact with posts');
      return;
    }

    // Test Firebase connection first
    const firebaseWorking = await testFirebaseConnection();
    if (!firebaseWorking) {
      Alert.alert(
        'Connection Error', 
        'Unable to connect to the server. Please check your internet connection and try again.',
        [{ text: 'OK' }]
      );
      return;
    }

    const postId = post.id;
    const userId = auth.currentUser.uid;
    console.log('Processing option1 selection for post:', postId, 'by user:', userId);
    
    // Check if user already selected option1 and wants to deselect
    const currentSelection = selectedOptions[postId];
    console.log('Current selection for this post:', currentSelection);
    
    if (currentSelection === 'option1') {
      console.log('User wants to deselect option1');
      // Deselect option1
      setSelectedOptions(prev => {
        const newSelections = { ...prev };
        delete newSelections[postId];
        return newSelections;
      });
      
      try {
        // Get current post data first to calculate new counts
        const postRef = doc(db, 'posts', postId);
        const postDoc = await getDoc(postRef);
        
        if (postDoc.exists()) {
          const postData = postDoc.data();
          const currentOption1Count = postData.option1Count || 0;
          const currentOption1SelectedBy = postData.option1SelectedBy || [];
          
          // Remove user from selectedBy array
          const updatedSelectedBy = currentOption1SelectedBy.filter(id => id !== userId);
          
          await setDoc(postRef, {
            option1Count: Math.max(0, currentOption1Count - 1),
            option1SelectedBy: updatedSelectedBy
          }, { merge: true });
          console.log('Option 1 deselected successfully');
        } else {
          console.log('Post not found, updating local state only');
        }
        return;
      } catch (error) {
        console.error('Error deselecting option 1:', error);
        // If the fields don't exist, just update local state
        console.log('Fields may not exist, updating local state only');
        return;
      }
    }
    
    // If user already selected option2, deselect it first
    if (currentSelection === 'option2') {
      console.log('User switching from option2 to option1');
      // Remove from option2
      try {
        const postRef = doc(db, 'posts', postId);
        const postDoc = await getDoc(postRef);
        
        if (postDoc.exists()) {
          const postData = postDoc.data();
          const currentOption2Count = postData.option2Count || 0;
          const currentOption2SelectedBy = postData.option2SelectedBy || [];
          
          // Remove user from option2
          const updatedOption2SelectedBy = currentOption2SelectedBy.filter(id => id !== userId);
          
          await setDoc(postRef, {
            option2Count: Math.max(0, currentOption2Count - 1),
            option2SelectedBy: updatedOption2SelectedBy
          }, { merge: true });
          console.log('Successfully removed from option2');
        }
      } catch (error) {
        console.error('Error removing from option2:', error);
        // Continue anyway, the user can still select option1
      }
    }
    
    // Update local state for visual feedback
    setSelectedOptions(prev => {
      const newState = { ...prev, [postId]: 'option1' };
      console.log('Setting selectedOptions for option1:', newState);
      return newState;
    });

    // Add animation feedback
    setOptionAnimations(prev => ({
      ...prev,
      [postId]: { option1: true }
    }));

    // Add pulse animation
    setPulseAnimations(prev => ({
      ...prev,
      [postId]: { option1: true }
    }));

    // Reset animation after delay
    setTimeout(() => {
      setOptionAnimations(prev => ({
        ...prev,
        [postId]: { option1: false }
      }));
      setPulseAnimations(prev => ({
        ...prev,
        [postId]: { option1: false }
      }));
    }, 200);

    try {
      console.log('Sending notification for option1 selection');
      // Send notification to post creator
      const userDoc = await getDoc(doc(db, 'users', userId));
      const userData = userDoc.data();
      console.log('User data retrieved:', userData?.username);

      await addDoc(collection(db, 'notifications'), {
        type: 'option_selected',
        fromUser: userId,
        fromUserName: userData?.username || 'Anonymous',
        fromUserProfilePic: userData?.profilePicture || null,
        toUser: post.userId,
        postId: postId,
        postImage: post.imageUrls?.[0] || null,
        optionSelected: 'Option 1',
        message: `${userData?.username || 'Someone'} selected Option 1 on your post`,
        createdAt: serverTimestamp(),
        read: false
      });
      console.log('Notification created successfully');

      console.log('Updating post with option1 selection');
      // Update post with option selection count - use setDoc with merge to ensure fields exist
      try {
        // Get current post data first to calculate new counts
        const postRef = doc(db, 'posts', postId);
        const postDoc = await getDoc(postRef);
        
        if (postDoc.exists()) {
          const postData = postDoc.data();
          const currentOption1Count = postData.option1Count || 0;
          const currentOption1SelectedBy = postData.option1SelectedBy || [];
          
          await setDoc(postRef, {
            option1Count: currentOption1Count + 1,
            option1SelectedBy: [...currentOption1SelectedBy, userId]
          }, { merge: true });
          console.log('Post updated successfully with option1');
        } else {
          // Post doesn't exist, create it with option1
          await setDoc(postRef, {
            option1Count: 1,
            option1SelectedBy: [userId],
            option2Count: 0,
            option2SelectedBy: []
          }, { merge: true });
          console.log('Post created successfully with option1');
        }
    } catch (error) {
        console.error('Error updating post with option1:', error);
        throw error; // Re-throw to be caught by outer catch
      }

      console.log('Option 1 selected successfully');
    } catch (error) {
      console.error('Error selecting option 1:', error);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      
      // If it's a permission error, use local fallback
      if (error.code === 'permission-denied') {
        console.log('Permission denied, using local fallback for option1');
        // Revert local state change
        setSelectedOptions(prev => {
          const newSelections = { ...prev };
          delete newSelections[postId];
          return newSelections;
        });
        
        // Use local fallback instead
        handleOptionFallback(postId, 'option1');
        return;
      }
      
      // Provide more specific error information for other errors
      if (error.code === 'unauthenticated') {
        Alert.alert(
          'Authentication Required', 
          'Please sign in to perform this action.',
          [{ text: 'OK' }]
        );
      } else {
        console.error('Full error details:', error);
        Alert.alert(
          'Error', 
          `Failed to select option: ${error.message || 'Unknown error'}. Please try again.`
        );
      }
      
      // Revert local state change on error
      setSelectedOptions(prev => {
        const newSelections = { ...prev };
        delete newSelections[postId];
        return newSelections;
      });
    }
  };

  const handleOption2Press = async (post) => {
    if (!auth.currentUser) {
      Alert.alert('Sign in required', 'Please sign in to interact with posts');
      return;
    }

    const postId = post.id;
    const userId = auth.currentUser.uid;
    
    // Check if user already selected option2 and wants to deselect
    const currentSelection = selectedOptions[postId];
    console.log('Current selection for this post:', currentSelection);
    
    if (currentSelection === 'option2') {
      console.log('User wants to deselect option2');
      // Deselect option2
      setSelectedOptions(prev => {
        const newSelections = { ...prev };
        delete newSelections[postId];
        return newSelections;
      });
      
      try {
        // Get current post data first to calculate new counts
        const postRef = doc(db, 'posts', postId);
        const postDoc = await getDoc(postRef);
        
        if (postDoc.exists()) {
          const postData = postDoc.data();
          const currentOption2Count = postData.option2Count || 0;
          const currentOption2SelectedBy = postData.option2SelectedBy || [];
          
          // Remove user from selectedBy array
          const updatedSelectedBy = currentOption2SelectedBy.filter(id => id !== userId);
          
          await setDoc(postRef, {
            option2Count: Math.max(0, currentOption2Count - 1),
            option2SelectedBy: updatedSelectedBy
          }, { merge: true });
          console.log('Option 2 deselected successfully');
        } else {
          console.log('Post not found, updating local state only');
        }
        return;
      } catch (error) {
        console.error('Error deselecting option 2:', error);
        // If the fields don't exist, just update local state
        console.log('Fields may not exist, updating local state only');
        return;
      }
    }
    
    // If user already selected option1, deselect it first
    if (currentSelection === 'option1') {
      console.log('User switching from option1 to option2');
      // Remove from option1
      try {
        const postRef = doc(db, 'posts', postId);
        const postDoc = await getDoc(postRef);
        
        if (postDoc.exists()) {
          const postData = postDoc.data();
          const currentOption1Count = postData.option1Count || 0;
          const currentOption1SelectedBy = postData.option1SelectedBy || [];
          
          // Remove user from option1
          const updatedOption1SelectedBy = currentOption1SelectedBy.filter(id => id !== userId);
          
          await setDoc(postRef, {
            option1Count: Math.max(0, currentOption1Count - 1),
            option1SelectedBy: updatedOption1SelectedBy
          }, { merge: true });
          console.log('Successfully removed from option1');
        }
      } catch (error) {
        console.error('Error removing from option1:', error);
        // Continue anyway, the user can still select option2
      }
    }
    
    // Update local state for visual feedback
    setSelectedOptions(prev => {
      const newState = { ...prev, [postId]: 'option2' };
      console.log('Setting selectedOptions for option2:', newState);
      return newState;
    });

    // Add animation feedback
    setOptionAnimations(prev => ({
      ...prev,
      [postId]: { option2: true }
    }));

    // Add pulse animation
    setPulseAnimations(prev => ({
      ...prev,
      [postId]: { option2: true }
    }));

    // Reset animation after delay
    setTimeout(() => {
      setOptionAnimations(prev => ({
        ...prev,
        [postId]: { option2: false }
      }));
      setPulseAnimations(prev => ({
        ...prev,
        [postId]: { option2: false }
      }));
    }, 200);

    try {
      // Send notification to post creator
      const userDoc = await getDoc(doc(db, 'users', userId));
      const userData = userDoc.data();

      await addDoc(collection(db, 'notifications'), {
        type: 'option_selected',
        fromUser: userId,
        fromUserName: userData?.username || 'Anonymous',
        fromUserProfilePic: userData?.profilePicture || null,
        toUser: post.userId,
        postId: postId,
        postImage: post.imageUrls?.[0] || null,
        optionSelected: 'Option 2',
        message: `${userData?.username || 'Someone'} selected Option 2 on your post`,
        createdAt: serverTimestamp(),
        read: false
      });

      // Update post with option selection count - use setDoc with merge to ensure fields exist
      try {
        // Get current post data first to calculate new counts
        const postRef = doc(db, 'posts', postId);
        const postDoc = await getDoc(postRef);
        
        if (postDoc.exists()) {
          const postData = postDoc.data();
          const currentOption2Count = postData.option2Count || 0;
          const currentOption2SelectedBy = postData.option2SelectedBy || [];
          
          await setDoc(postRef, {
            option2Count: currentOption2Count + 1,
            option2SelectedBy: [...currentOption2SelectedBy, userId]
          }, { merge: true });
          console.log('Post updated successfully with option2');
        } else {
          // Post doesn't exist, create it with option2
          await setDoc(postRef, {
            option1Count: 0,
            option1SelectedBy: [],
            option2Count: 1,
            option2SelectedBy: [userId]
          }, { merge: true });
          console.log('Post created successfully with option2');
        }
      } catch (error) {
        console.error('Error updating post with option2:', error);
        throw error; // Re-throw to be caught by outer catch
      }

      console.log('Option 2 selected successfully');
    } catch (error) {
      console.error('Error selecting option 2:', error);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      
      // If it's a permission error, use local fallback
      if (error.code === 'permission-denied') {
        console.log('Permission denied, using local fallback for option2');
        // Revert local state change
        setSelectedOptions(prev => {
          const newSelections = { ...prev };
          delete newSelections[postId];
          return newSelections;
        });
        
        // Use local fallback instead
        handleOptionFallback(postId, 'option2');
        return;
      }
      
      // Provide more specific error information for other errors
      if (error.code === 'unauthenticated') {
        Alert.alert(
          'Authentication Required', 
          'Please sign in to perform this action.',
          [{ text: 'OK' }]
        );
      } else {
        console.error('Full error details:', error);
        Alert.alert(
          'Error', 
          `Failed to select option: ${error.message || 'Unknown error'}. Please try again.`
        );
      }
      
      // Revert local state change on error
      setSelectedOptions(prev => {
        const newSelections = { ...prev };
        delete newSelections[postId];
        return newSelections;
      });
    }
  };

  const renderStars = (rating) => {
    const stars = [];
    const ratingValue = rating || 0;
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Ionicons 
          key={i} 
          name={i <= ratingValue ? "star" : "star-outline"} 
          color={i <= ratingValue ? '#FFD700' : '#808080'} 
          size={12} 
        />
      );
    }
    return stars;
  };

  const renderPost = useCallback((post, index) => {
    // Get the current header state for this post
    const currentHeaderState = showHeaders[post.id];
    if (!post) {
      console.log('No post to render');
      return null;
    }

    console.log('Rendering post:', post.id);
    console.log('Post data:', {
      id: post.id,
      imageUrls: post.imageUrls,
      currentImageIndex: currentImageIndices[post.id] || 0,
      imageUrl: post.imageUrls?.[currentImageIndices[post.id] || 0]
    });

    let formattedDate = 'Date unavailable';
    try {
      if (post.createdAt) {
        if (post.createdAt.toDate) {
          formattedDate = format(post.createdAt.toDate(), 'MMM dd, yyyy');
        } else if (post.createdAt.seconds) {
          formattedDate = format(new Date(post.createdAt.seconds * 1000), 'MMM dd, yyyy');
        } else if (typeof post.createdAt === 'string') {
          formattedDate = format(new Date(post.createdAt), 'MMM dd, yyyy');
        } else if (post.createdAt instanceof Date) {
          formattedDate = format(post.createdAt, 'MMM dd, yyyy');
        }
      }
    } catch (error) {
      console.error('Error formatting date:', error);
      formattedDate = 'Date unavailable';
    }

    return (
      <Animated.View
        style={[styles.card, {
          transform: [
            { translateX: swipeAnim },
            { rotate: rotateAnim.interpolate({
              inputRange: [-180, 0, 180],
              outputRange: ['-180deg', '0deg', '180deg']
            })},
            { scale: scaleAnim }
          ]
        }]}
      >
        <View style={styles.postContent}>
          <TouchableWithoutFeedback onPress={handleImageTap(post.id, post.imageUrls?.length || 0)}>
            <View style={styles.imageContainer}>
              {console.log('Image URL:', post.imageUrls?.[currentImageIndices[post.id] || 0], 'for post:', post.id)}
              <Image 
                source={{ uri: post.imageUrls?.[currentImageIndices[post.id] || 0] }} 
                style={styles.postImage} 
                onError={(error) => console.log('Image loading error:', error)}
                onLoad={() => console.log('Image loaded successfully for post:', post.id)}
                defaultSource={require('../assets/default-avatar.png')}
              />
              
              {(currentHeaderState === undefined || currentHeaderState === true) && (
                <View style={styles.overlayContainer}>
                  <Text style={[
                    styles.usernameHeader,
                    { color: post.textColors?.username || '#FFFFFF' }
                  ]}>
                    {(post.username || 'Anonymous').toUpperCase()}
                  </Text>
                  <Text style={[
                    styles.postTitle,
                    { color: post.textColors?.caption || '#FFFFFF' }
                  ]}>
                    {(post.caption || '').toUpperCase()}
                  </Text>
                  <Text style={[
                    styles.dateText,
                    { color: post.textColors?.date || '#FFFFFF' }
                  ]}>
                    {formattedDate}
                  </Text>
                </View>
              )}

              <TouchableOpacity
                style={styles.linkIcon}
                onPress={() => toggleLinksVisibility(post.id)}
              >
                <Ionicons name="link" size={20} color="#fff" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.headerToggleIcon}
                onPress={() => toggleHeaderVisibility(post.id)}
              >
                <Ionicons 
                  name={(currentHeaderState === undefined || currentHeaderState === true) ? "eye-off" : "eye"} 
                  size={20} 
                  color="#fff" 
                />
              </TouchableOpacity>

              {showLinksForPost[post.id] && post.imageLinks && 
                post.imageLinks[currentImageIndices[post.id] || 0]?.map((link, linkIndex) => (
                  <TouchableOpacity
                    key={linkIndex}
                    style={[styles.linkMarker, { left: `${link.x * 100}%`, top: `${link.y * 100}%` }]}
                    onPress={() => handleLinkPress(link.url)}
                  >
                    <Text style={styles.linkLabel}>{link.label}</Text>
                  </TouchableOpacity>
              ))}

              {post.imageUrls.length > 1 && (
                <View style={styles.optionsContainer}>
                  <TouchableOpacity 
                    style={[
                      styles.optionButton,
                      selectedOptions[post.id] === 'option1' && styles.optionButtonSelected,
                      optionAnimations[post.id]?.option1 && styles.optionButtonPressed,
                      pulseAnimations[post.id]?.option1 && styles.optionButtonPulse
                    ]}
                    onPress={() => handleOption1Press(post)}
                    activeOpacity={0.7}
                  >
                    <Text style={[
                      styles.optionButtonText,
                      selectedOptions[post.id] === 'option1' && styles.optionButtonTextSelected
                    ]}>
                      {selectedOptions[post.id] === 'option1' ? '✓ OPTION 1' : 'OPTION 1'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[
                      styles.optionButton,
                      selectedOptions[post.id] === 'option2' && styles.optionButtonSelected,
                      optionAnimations[post.id]?.option2 && styles.optionButtonPressed,
                      pulseAnimations[post.id]?.option2 && styles.optionButtonPulse
                    ]}
                    onPress={() => handleOption2Press(post)}
                    activeOpacity={0.7}
                  >
                    <Text style={[
                      styles.optionButtonText,
                      selectedOptions[post.id] === 'option2' && styles.optionButtonTextSelected
                    ]}>
                      {selectedOptions[post.id] === 'option2' ? '✓ OPTION 2' : 'OPTION 2'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </TouchableWithoutFeedback>
          
          <View style={styles.footerContainer}>
            <View style={styles.actionContainer}>
              <View style={styles.leftActions}>
            <TouchableOpacity 
                  onPress={() => handleAction('likes', post.id)}
              style={styles.actionButton}
                >
                  <Ionicons 
                    name={likes[post.id] ? "thumbs-up" : "thumbs-up-outline"} 
                    size={24} 
                    color={likes[post.id] ? '#BC8F8F' : 'white'} 
                  />
            </TouchableOpacity>
            <TouchableOpacity 
                  onPress={() => handleAction('dislikes', post.id)}
              style={styles.actionButton}
                >
                  <Ionicons 
                    name={dislikes[post.id] ? "thumbs-down" : "thumbs-down-outline"} 
                    size={24} 
                    color={dislikes[post.id] ? '#BC8F8F' : 'white'} 
                  />
            </TouchableOpacity>
            <TouchableOpacity 
                  onPress={() => handleAction('comments', post.id)}
              style={styles.actionButton}
                >
                  <Ionicons 
                    name="chatbubble-outline" 
                    size={24} 
                    color="white" 
                  />
            </TouchableOpacity>
            <TouchableOpacity 
                  onPress={() => handleAction('share', post.id)}
              style={styles.actionButton}
                >
                  <Ionicons 
                    name="share-outline" 
                    size={24} 
                    color="white" 
                  />
            </TouchableOpacity>
              </View>
              <TouchableOpacity 
                onPress={() => handleAction('bookmarks', post.id)}
                style={styles.actionButton}
              >
                <Ionicons 
                  name={bookmarks[post.id] ? "bookmark" : "bookmark-outline"} 
                  size={24} 
                  color={bookmarks[post.id] ? '#BC8F8F' : 'white'} 
                />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Animated.View>
    );
  }, [
    swipeAnim, 
    rotateAnim, 
    scaleAnim, 
    currentImageIndices, 
    selectedOptions, 
    showHeaders, 
    showLinksForPost, 
    toggleLinksVisibility,
    toggleHeaderVisibility,
    handleAction,
    handleOption1Press,
    handleOption2Press,
    handleImageTap
  ]);

    return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      <View style={styles.container}>
        <View 
          style={styles.postsContainer}
          onTouchStart={(e) => handleTouchStart(e)}
          onTouchEnd={(e) => handleTouchEnd(e)}
        >
          {/* Custom Header with OutfitBuddy Logo */}
          <View style={styles.customHeader}>
            <Image 
              source={require('../assets/Outfit Buddy (6).png')} 
              style={styles.headerLogo}
              resizeMode="contain"
            />
            <View style={styles.headerRightContainer}>
              <TouchableOpacity
                style={styles.notificationButton}
                onPress={() => navigation.navigate('Notifications')}
              >
                <Ionicons name="notifications" size={24} color="#fff" />
                {unreadNotifications > 0 && (
                  <View style={styles.badgeContainer}>
                    <Text style={styles.badgeText}>
                      {unreadNotifications > 99 ? '99+' : unreadNotifications}
                    </Text>
      </View>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.uploadButton}
                onPress={() => {
                  console.log('Upload button clicked, navigating to Upload screen');
                  try {
                    navigation.push('Upload');
                  } catch (error) {
                    console.error('Navigation error:', error);
                    // Fallback to navigate
                    navigation.navigate('Upload');
                  }
                }}
              >
                <Ionicons name="add" size={24} color="#fff" />
              </TouchableOpacity>

      </View>
      </View>

          {/* Segment Control */}
          <View style={styles.segmentControl}>
          <TouchableOpacity 
              style={[styles.segmentButton, activeTab === 'friends' && styles.segmentButtonActive]}
              onPress={() => handleTabChange('friends')}
          >
              <Text style={[styles.segmentButtonText, activeTab === 'friends' && styles.segmentButtonTextActive]}>
                Friends
              </Text>
          </TouchableOpacity>
          <TouchableOpacity 
              style={[styles.segmentButton, activeTab === 'popular' && styles.segmentButtonActive]}
              onPress={() => handleTabChange('popular')}
          >
              <Text style={[styles.segmentButtonText, activeTab === 'popular' && styles.segmentButtonTextActive]}>
                Popular
              </Text>
          </TouchableOpacity>
          

          
          {/* Debug button - Hidden but keeping function for future use */}
          {/* <TouchableOpacity 
              style={styles.debugButton}
              onPress={debugFollowStatus}
          >
              <Text style={styles.debugButtonText}>
                Debug
              </Text>
          </TouchableOpacity> */}
        </View>



          {loading ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color="#BC8F8F" />
            </View>
          ) : error ? (
            <View style={styles.centerContainer}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : filteredPosts.length === 0 ? (
            <View style={styles.centerContainer}>
              <Text style={styles.noPostsText}>
                {activeTab === 'friends' 
                  ? 'No posts from people you follow yet. Start following some users!' 
                  : 'No posts available'
                }
              </Text>
            </View>
          ) : (
            <View style={styles.postContainer}>
              {filteredPosts[currentIndex] && renderPost(filteredPosts[currentIndex], currentIndex)}
            </View>
          )}
      </View>

        {/* Bottom Navigation Bar - REMOVED - Main app navigation handles this */}
      </View>
    </SafeAreaView>
  );
}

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
  postContainer: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 0,
  },
  postContent: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  imageContainer: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#333',
  },
  postImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  overlayContainer: {
    position: 'absolute',
    top: 20,
    left: 0,
    right: 0,
    padding: 20,
    alignItems: 'center',
  },
  usernameHeader: {
    fontSize: 14,
    marginBottom: 5,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
    textTransform: 'uppercase',
  },
  postTitle: {
    fontSize: 32,
    marginBottom: 5,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
    textAlign: 'center',
    textTransform: 'uppercase',
    paddingHorizontal: 10,
  },
  dateText: {
    fontSize: 14,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
  },
  footerContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 0,
  },
  actionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
  },
  leftActions: {
    flexDirection: 'row',
    gap: 20,
  },
  actionButton: {
    padding: 5,
  },
  actionIcon: {
    width: 20,
    height: 20,
  },
  optionButton: {
    backgroundColor: '#333',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginHorizontal: 4,
    minWidth: 65,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  optionButtonText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  optionButtonSelected: {
    backgroundColor: '#BC8F8F',
    transform: [{ scale: 1.05 }],
    borderColor: 'transparent',
    shadowColor: '#BC8F8F',
    shadowOpacity: 0.4,
  },
  optionButtonTextSelected: {
    color: 'white',
    fontWeight: '900',
  },
  optionButtonPressed: {
    transform: [{ scale: 0.95 }],
    backgroundColor: '#8B6B6B',
    shadowOpacity: 0.6,
  },
  optionButtonPulse: {
    transform: [{ scale: 1.1 }],
    backgroundColor: '#8B6B6B',
    shadowOpacity: 0.8,
  },
  linkIcon: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerToggleIcon: {
    position: 'absolute',
    top: 60,
    left: 10,
    backgroundColor: '#BC8F8F',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  linkMarker: {
    position: 'absolute',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 5,
    padding: 5,
  },
  linkLabel: {
    color: 'white',
    fontSize: 12,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: 'red',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 20,
  },
  noPostsText: {
    color: '#666',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 20,
  },
  optionsContainer: {
    position: 'absolute',
    bottom: 50,
    left: 3, 
    flexDirection: 'row', 
    justifyContent: 'flex-start',
    gap: 10,
    padding: 10,
  },
  postsContainer: {
    flex: 1,
    width: '100%',
    marginBottom: 0,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: 10,
    position: 'absolute',
    top: 0,
    right: 0,
    zIndex: 1,
  },
  headerLogo: {
    width: 100,
    height: 40,
  },
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  uploadButton: {
    padding: 8,
    backgroundColor: '#BC8F8F',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationButton: {
    padding: 8,
    position: 'relative',
  },

  badgeContainer: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: '#BC8F8F',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 2,
  },
  badgeText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  card: {
    position: 'absolute',
    width: '90%',
    height: '95%',
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    overflow: 'hidden',
    left: '5%',
    top: 25,
  },
  segmentControl: {
    flexDirection: 'row',
    backgroundColor: '#1a1a1a',
    borderRadius: 20,
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 0,
    overflow: 'hidden',
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
  },
  segmentButtonActive: {
    backgroundColor: '#BC8F8F',
  },
  segmentButtonText: {
    color: '#808080',
    fontSize: 14,
    fontWeight: 'bold',
  },
  segmentButtonTextActive: {
    color: 'white',
  },
  customHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: '#1a1a1a',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },

  debugButton: {
    backgroundColor: '#BC8F8F',
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 20,
    marginHorizontal: 5,
    minWidth: 80,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  debugButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
  },
});

