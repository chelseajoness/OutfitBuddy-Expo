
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
  Pressable,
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

  const flipAnim = useRef(new Animated.Value(0)).current;
  const [touchStart, setTouchStart] = useState(0);
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const [likes, setLikes] = useState({});
  const [dislikes, setDislikes] = useState({});
  const [bookmarks, setBookmarks] = useState({});

  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const [isAnimating, setIsAnimating] = useState(false);

  const [activeTab, setActiveTab] = useState('friends'); 

  const [selectedOptions, setSelectedOptions] = useState({});
  const [optionAnimations, setOptionAnimations] = useState({});
  const [pulseAnimations, setPulseAnimations] = useState({});
  const [processingOptions, setProcessingOptions] = useState({});

  useEffect(() => {
    console.log('selectedOptions state changed:', selectedOptions);
  }, [selectedOptions]);
  const [initializationAttempted, setInitializationAttempted] = useState(false);
  const [followingUsers, setFollowingUsers] = useState([]);
  const [filteredPosts, setFilteredPosts] = useState([]);
  const [showHeaders, setShowHeaders] = useState({});

  const navigation = useNavigation();

  useEffect(() => {
    let postsUnsubscribe = null;
    let notificationsUnsubscribe = null;

    const loadData = async () => {
      setLoading(true);
      try {
        postsUnsubscribe = await fetchPosts();
        
        await Promise.all([
          fetchUserInteractions(),
          loadUserOptionSelections()
        ]);
      } catch (error) {
        console.error('Error loading data:', error);
        setError('Failed to load content');
      } finally {
        setLoading(false);
      }
    };

    loadData();

    return () => {
      if (postsUnsubscribe) {
        postsUnsubscribe();
      }
      if (notificationsUnsubscribe) {
        notificationsUnsubscribe();
      }
    };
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
    if (posts.length > 0) {
      loadUserOptionSelections();
    }
  }, [posts]);

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, 'notifications'),
      where('toUser', '==', auth.currentUser.uid),
      where('read', '==', false)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setUnreadNotifications(snapshot.docs.length);
    }, (error) => {
      if (error.code === 'permission-denied') {
        console.log('Permission denied for notifications - user may have signed out');
        setUnreadNotifications(0);
      } else {
        console.error('Error fetching notifications:', error);
      }
    });

    return () => unsubscribe();
  }, [auth.currentUser]);

  useEffect(() => {
    if (auth.currentUser && posts.length > 0) {
      fetchUserInteractions();
      loadUserOptionSelections();
      fetchFollowingUsers();
    }
  }, [auth.currentUser, posts.length]);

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
        
        const initialHeaders = {};
        fetchedPosts.forEach(post => {
          initialHeaders[post.id] = true;
        });
        setShowHeaders(initialHeaders);
        
        if (auth.currentUser) {
          loadUserOptionSelections();
        }
      }, (error) => {
        if (error.code === 'permission-denied') {
          console.log('Permission denied for posts - user may have signed out');
          setPosts([]);
          setLoading(false);
        } else {
          console.error('Error fetching posts:', error);
          setError('Failed to load posts');
          setLoading(false);
        }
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

  const loadUserOptionSelections = async () => {
    if (!auth.currentUser) return;
    
    console.log('loadUserOptionSelections called');
    console.log('Current selectedOptions before load:', selectedOptions);
    
    try {
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      const userData = userDoc.data();
      
      const userSelections = {};
      posts.forEach(post => {
        if (!selectedOptions[post.id]) {
          if (post.option1SelectedBy?.includes(auth.currentUser.uid)) {
            userSelections[post.id] = 'option1';
            console.log('Loading option1 for post:', post.id);
          } else if (post.option2SelectedBy?.includes(auth.currentUser.uid)) {
            userSelections[post.id] = 'option2';
            console.log('Loading option2 for post:', post.id);
          }
        } else {
          console.log('Skipping post with existing local selection:', post.id, selectedOptions[post.id]);
        }
      });
      
      if (Object.keys(userSelections).length > 0) {
        console.log('Updating selectedOptions with new selections:', userSelections);
        setSelectedOptions(prev => ({ ...prev, ...userSelections }));
      } else {
        console.log('No new selections to load');
      }
    } catch (error) {
      console.error('Error loading user option selections:', error);
    }
  };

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
      
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        const following = userData.following || [];
        
        const validFollowing = following.filter(userId => 
          userId && userId.length >= 28 && userId.includes('_') === false
        );
        
        if (validFollowing.length !== following.length) {
          console.log('Found invalid follow IDs, cleaning up...');
          console.log('Before cleanup:', following);
          console.log('After cleanup:', validFollowing);
          
          await updateDoc(doc(db, 'users', auth.currentUser.uid), {
            following: validFollowing
          });
          
          setFollowingUsers(validFollowing);
          console.log('Follow data cleaned up successfully');
          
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

  const filterPostsByTab = () => {
    if (activeTab === 'friends') {
      if (!followingUsers || followingUsers.length === 0) {
        setFilteredPosts([]);
        return;
      }
      
      const friendsPosts = posts.filter(post => {
        return followingUsers.includes(post.userId);
      });
      
      setFilteredPosts(friendsPosts);
    } else {
      setFilteredPosts(posts);
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setCurrentIndex(0); 
  };

  const SKIP_INITIALIZATION = true;

  const handleOptionFallback = (postId, optionType) => {
    const currentSelection = selectedOptions[postId];
    
    if (currentSelection === optionType) {
      setSelectedOptions(prev => {
        const newSelections = { ...prev };
        delete newSelections[postId];
        return newSelections;
      });
      return;
    }
    
    setSelectedOptions(prev => {
      const newState = { ...prev, [postId]: optionType };
      console.log('Fallback: Setting selectedOptions:', newState);
      return newState;
    });
    
    setOptionAnimations(prev => ({
        ...prev,
      [postId]: { [optionType]: true }
      }));
    
    setPulseAnimations(prev => ({
        ...prev,
      [postId]: { [optionType]: true }
    }));
    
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

  const debugFollowStatus = async () => {
    if (!auth.currentUser) return;
    
    try {
      console.log('=== DEBUG FOLLOW STATUS ===');
      console.log('Current user UID:', auth.currentUser.uid);
      
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        console.log('Current user data:', userData);
        console.log('Following array:', userData.following);
        console.log('Following array length:', userData.following?.length || 0);
        
        if (userData.following && userData.following.length > 0) {
          console.log('Checking followed users...');
          for (const followedUserId of userData.following) {
            console.log('Checking followed user ID:', followedUserId);
            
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
      console.log('User data for notification:', userData);
      console.log('Profile picture URL:', userData?.profilePhoto);

      switch(type) {
        case 'likes':
          const newLikeState = !likes[postId];
          const wasDisliked = dislikes[postId];
          
          setLikes(prev => ({
            ...prev,
            [postId]: newLikeState
          }));
          
          if (newLikeState && wasDisliked) {
            setDislikes(prev => ({
              ...prev,
              [postId]: false
            }));
          }

          if (newLikeState) {
            console.log('Creating like notification');
            await addDoc(collection(db, 'notifications'), {
              type: 'like',
              fromUser: userId,
              fromUserName: userData.username || 'Anonymous',
              fromUserProfilePic: userData.profilePhoto || null,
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
              likedBy: newLikeState ? [...(Array.isArray(postData.likedBy) ? postData.likedBy : []), userId] : (Array.isArray(postData.likedBy) ? postData.likedBy : []).filter(id => id !== userId),
              dislikeCount: (newLikeState && wasDisliked) ? Math.max(0, (postData.dislikeCount || 0) - 1) : (postData.dislikeCount || 0),
              dislikedBy: (newLikeState && wasDisliked) ? (Array.isArray(postData.dislikedBy) ? postData.dislikedBy : []).filter(id => id !== userId) : (Array.isArray(postData.dislikedBy) ? postData.dislikedBy : [])
            }),
            updateDoc(userRef, {
              likes: newLikeState ? [...(Array.isArray(userData.likes) ? userData.likes : []), postId] : (Array.isArray(userData.likes) ? userData.likes : []).filter(id => id !== postId),
              dislikes: (newLikeState && wasDisliked) ? (Array.isArray(userData.dislikes) ? userData.dislikes : []).filter(id => id !== postId) : (Array.isArray(userData.dislikes) ? userData.dislikes : [])
            })
          ]);
          break;

        case 'dislikes':
          const newDislikeState = !dislikes[postId];
          const wasLiked = likes[postId];
          
          setDislikes(prev => ({
            ...prev,
            [postId]: newDislikeState
          }));
          
          if (newDislikeState && wasLiked) {
            setLikes(prev => ({
              ...prev,
              [postId]: false
            }));
          }

          if (newDislikeState) {
            console.log('Creating dislike notification');
            await addDoc(collection(db, 'notifications'), {
              type: 'dislike',
              fromUser: userId,
              fromUserName: userData.username || 'Anonymous',
              fromUserProfilePic: userData.profilePhoto || null,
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
              dislikedBy: newDislikeState ? [...(Array.isArray(postData.dislikedBy) ? postData.dislikedBy : []), userId] : (Array.isArray(postData.dislikedBy) ? postData.dislikedBy : []).filter(id => id !== userId),
              likeCount: (newDislikeState && wasLiked) ? Math.max(0, (postData.likeCount || 0) - 1) : (postData.likeCount || 0),
              likedBy: (newDislikeState && wasLiked) ? (Array.isArray(postData.likedBy) ? postData.likedBy : []).filter(id => id !== userId) : (Array.isArray(postData.likedBy) ? postData.likedBy : [])
            }),
            updateDoc(userRef, {
              dislikes: newDislikeState ? [...(Array.isArray(userData.dislikes) ? userData.dislikes : []), postId] : (Array.isArray(userData.dislikes) ? userData.dislikes : []).filter(id => id !== postId),
              likes: (newDislikeState && wasLiked) ? (Array.isArray(userData.likes) ? userData.likes : []).filter(id => id !== postId) : (Array.isArray(userData.likes) ? userData.likes : [])
            })
          ]);
          break;

        case 'comments':
          try {
            console.log('Navigating to comments for post:', postId);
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
          try {
            await Share.share({
              message: `Check out this post: ${postData.caption || 'Amazing content!'}`,
              title: 'Shared from OutfitBuddy'
            });
            
            console.log('Creating share notification');
            await addDoc(collection(db, 'notifications'), {
              type: 'share',
              fromUser: userId,
              fromUserName: userData.username || 'Anonymous',
              fromUserProfilePic: userData.profilePhoto || null,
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

          const currentSavedPosts = userData.savedPosts || [];
          const savedPostsDates = userData.savedPostsDates || {};
          
          if (newBookmarkState) {
            const updatedSavedPosts = [...currentSavedPosts, postId];
            const updatedSavedPostsDates = {
              ...savedPostsDates,
              [postId]: Date.now()
            };
            
            await updateDoc(userRef, {
              savedPosts: updatedSavedPosts,
              savedPostsDates: updatedSavedPostsDates,
              bookmarks: newBookmarkState ? [...(Array.isArray(userData.bookmarks) ? userData.bookmarks : []), postId] : (Array.isArray(userData.bookmarks) ? userData.bookmarks : []).filter(id => id !== postId)
            });

            console.log('Post saved successfully');
          } else {
            const updatedSavedPosts = currentSavedPosts.filter(id => id !== postId);
            const updatedSavedPostsDates = { ...savedPostsDates };
            delete updatedSavedPostsDates[postId];
            
            await updateDoc(userRef, {
              savedPosts: updatedSavedPosts,
              savedPostsDates: updatedSavedPostsDates,
              bookmarks: newBookmarkState ? [...(Array.isArray(userData.bookmarks) ? userData.bookmarks : []), postId] : (Array.isArray(userData.bookmarks) ? userData.bookmarks : []).filter(id => id !== postId)
            });

            console.log('Post removed from saved posts');
          }
          break;
      }
    } catch (error) {
      console.error('Error in handleAction:', error);
      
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

  const handleOption1Press = useCallback(async (post) => {
    console.log('handleOption1Press called for post:', post.id);
    
    if (!auth.currentUser) {
      console.log('No authenticated user');
      Alert.alert('Sign in required', 'Please sign in to interact with posts');
      return;
    }

    const postId = post.id;
    
    if (processingOptions[postId]) {
      console.log('Option processing already in progress for post:', postId);
      return;
    }
    
    setProcessingOptions(prev => ({ ...prev, [postId]: true }));

    const firebaseWorking = await testFirebaseConnection();
    if (!firebaseWorking) {
      Alert.alert(
        'Connection Error', 
        'Unable to connect to the server. Please check your internet connection and try again.',
        [{ text: 'OK' }]
      );
      setProcessingOptions(prev => {
        const newState = { ...prev };
        delete newState[postId];
        return newState;
      });
      return;
    }

    const userId = auth.currentUser.uid;
    console.log('Processing option1 selection for post:', postId, 'by user:', userId);
    
    const currentSelection = selectedOptions[postId];
    console.log('Current selection for this post:', currentSelection);
    console.log('All selectedOptions state:', selectedOptions);
    
    if (currentSelection === 'option1') {
      console.log('User wants to deselect option1');
      console.log('Before deselection - selectedOptions:', selectedOptions);
      setSelectedOptions(prev => {
        const newSelections = { ...prev };
        delete newSelections[postId];
        console.log('After deselection - new selectedOptions:', newSelections);
        return newSelections;
      });
      
      try {
        const postRef = doc(db, 'posts', postId);
        const postDoc = await getDoc(postRef);
        
        if (postDoc.exists()) {
          const postData = postDoc.data();
          const currentOption1Count = postData.option1Count || 0;
          const currentOption1SelectedBy = postData.option1SelectedBy || [];
          
          const updatedSelectedBy = currentOption1SelectedBy.filter(id => id !== userId);
          
          await setDoc(postRef, {
            option1Count: Math.max(0, currentOption1Count - 1),
            option1SelectedBy: updatedSelectedBy
          }, { merge: true });
          console.log('Option 1 deselected successfully');
        } else {
          console.log('Post not found, updating local state only');
        }
        setProcessingOptions(prev => {
          const newState = { ...prev };
          delete newState[postId];
          return newState;
        });
        return;
      } catch (error) {
        console.error('Error deselecting option 1:', error);
        console.log('Fields may not exist, updating local state only');
        setProcessingOptions(prev => {
          const newState = { ...prev };
          delete newState[postId];
          return newState;
        });
        return;
      }
    }
    
    setSelectedOptions(prev => {
      const newState = { ...prev, [postId]: 'option1' };
      console.log('Setting selectedOptions for option1:', newState);
      return newState;
    });

    let databaseUpdates = {};
    const postRef = doc(db, 'posts', postId);
    
    if (currentSelection === 'option2') {
      console.log('User switching from option2 to option1');
    }

    setOptionAnimations(prev => ({
      ...prev,
      [postId]: { option1: true }
    }));

    setPulseAnimations(prev => ({
      ...prev,
      [postId]: { option1: true }
    }));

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
      const userDoc = await getDoc(doc(db, 'users', userId));
      const userData = userDoc.data();
      console.log('User data retrieved:', userData?.username);

      await addDoc(collection(db, 'notifications'), {
        type: 'option_selected',
        fromUser: userId,
        fromUserName: userData?.username || 'Anonymous',
        fromUserProfilePic: userData?.profilePhoto || null,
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
      try {
        const postDoc = await getDoc(postRef);
        const postData = postDoc.exists() ? postDoc.data() : {};
        
        const currentOption1Count = postData.option1Count || 0;
        const currentOption1SelectedBy = Array.isArray(postData.option1SelectedBy) ? postData.option1SelectedBy : [];
        const currentOption2Count = postData.option2Count || 0;
        const currentOption2SelectedBy = Array.isArray(postData.option2SelectedBy) ? postData.option2SelectedBy : [];
        
        const updates = {
          option1Count: currentOption1Count + 1,
          option1SelectedBy: [...currentOption1SelectedBy, userId]
        };
        
        if (currentSelection === 'option2') {
          updates.option2Count = Math.max(0, currentOption2Count - 1);
          updates.option2SelectedBy = currentOption2SelectedBy.filter(id => id !== userId);
        }
        
        await setDoc(postRef, updates, { merge: true });
        console.log('Post updated successfully with option1');
    } catch (error) {
        console.error('Error updating post with option1:', error);
        throw error; 
      }

      console.log('Option 1 selected successfully');
    } catch (error) {
      console.error('Error selecting option 1:', error);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      
      if (error.code === 'permission-denied') {
        console.log('Permission denied, using local fallback for option1');
        setSelectedOptions(prev => {
          const newSelections = { ...prev };
          delete newSelections[postId];
          return newSelections;
        });
        
        handleOptionFallback(postId, 'option1');
        return;
      }
      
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
      
      setSelectedOptions(prev => {
        const newSelections = { ...prev };
        delete newSelections[postId];
        return newSelections;
      });
    } finally {
      setProcessingOptions(prev => {
        const newState = { ...prev };
        delete newState[postId];
        return newState;
      });
    }
  }, [selectedOptions, setSelectedOptions, setOptionAnimations, setPulseAnimations, auth.currentUser, testFirebaseConnection, processingOptions]);

  const handleOption2Press = useCallback(async (post) => {
    console.log('handleOption2Press called for post:', post.id);
    
    if (!auth.currentUser) {
      console.log('No authenticated user');
      Alert.alert('Sign in required', 'Please sign in to interact with posts');
      return;
    }

    const postId = post.id;
    
    if (processingOptions[postId]) {
      console.log('Option processing already in progress for post:', postId);
      return;
    }
    
    setProcessingOptions(prev => ({ ...prev, [postId]: true }));

    const firebaseWorking = await testFirebaseConnection();
    if (!firebaseWorking) {
      Alert.alert(
        'Connection Error', 
        'Unable to connect to the server. Please check your internet connection and try again.',
        [{ text: 'OK' }]
      );
      setProcessingOptions(prev => {
        const newState = { ...prev };
        delete newState[postId];
        return newState;
      });
      return;
    }

    const userId = auth.currentUser.uid;
    console.log('Processing option2 selection for post:', postId, 'by user:', userId);
    
    const currentSelection = selectedOptions[postId];
    console.log('Current selection for this post:', currentSelection);
    console.log('All selectedOptions state:', selectedOptions);
    
    if (currentSelection === 'option2') {
      console.log('User wants to deselect option2');
      console.log('Before deselection - selectedOptions:', selectedOptions);
      setSelectedOptions(prev => {
        const newSelections = { ...prev };
        delete newSelections[postId];
        console.log('After deselection - new selectedOptions:', newSelections);
        return newSelections;
      });
      
      try {
        const postRef = doc(db, 'posts', postId);
        const postDoc = await getDoc(postRef);
        
        if (postDoc.exists()) {
          const postData = postDoc.data();
          const currentOption2Count = postData.option2Count || 0;
          const currentOption2SelectedBy = postData.option2SelectedBy || [];
          
          const updatedSelectedBy = currentOption2SelectedBy.filter(id => id !== userId);
          
          await setDoc(postRef, {
            option2Count: Math.max(0, currentOption2Count - 1),
            option2SelectedBy: updatedSelectedBy
          }, { merge: true });
          console.log('Option 2 deselected successfully');
        } else {
          console.log('Post not found, updating local state only');
        }
        setProcessingOptions(prev => {
          const newState = { ...prev };
          delete newState[postId];
          return newState;
        });
        return;
      } catch (error) {
        console.error('Error deselecting option 2:', error);
        console.log('Fields may not exist, updating local state only');
        setProcessingOptions(prev => {
          const newState = { ...prev };
          delete newState[postId];
          return newState;
        });
        return;
      }
    }
    
    setSelectedOptions(prev => {
      const newState = { ...prev, [postId]: 'option2' };
      console.log('Setting selectedOptions for option2:', newState);
      return newState;
    });

    const postRef = doc(db, 'posts', postId);
    
    if (currentSelection === 'option1') {
      console.log('User switching from option1 to option2');
    }

    setOptionAnimations(prev => ({
      ...prev,
      [postId]: { option2: true }
    }));

    setPulseAnimations(prev => ({
      ...prev,
      [postId]: { option2: true }
    }));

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
      const userDoc = await getDoc(doc(db, 'users', userId));
      const userData = userDoc.data();

      await addDoc(collection(db, 'notifications'), {
        type: 'option_selected',
        fromUser: userId,
        fromUserName: userData?.username || 'Anonymous',
        fromUserProfilePic: userData?.profilePhoto || null,
        toUser: post.userId,
        postId: postId,
        postImage: post.imageUrls?.[0] || null,
        optionSelected: 'Option 2',
        message: `${userData?.username || 'Someone'} selected Option 2 on your post`,
        createdAt: serverTimestamp(),
        read: false
      });

      try {
        const postDoc = await getDoc(postRef);
        const postData = postDoc.exists() ? postDoc.data() : {};
        
        const currentOption1Count = postData.option1Count || 0;
        const currentOption1SelectedBy = Array.isArray(postData.option1SelectedBy) ? postData.option1SelectedBy : [];
        const currentOption2Count = postData.option2Count || 0;
        const currentOption2SelectedBy = Array.isArray(postData.option2SelectedBy) ? postData.option2SelectedBy : [];
        
        const updates = {
          option2Count: currentOption2Count + 1,
          option2SelectedBy: [...currentOption2SelectedBy, userId]
        };
        
        if (currentSelection === 'option1') {
          updates.option1Count = Math.max(0, currentOption1Count - 1);
          updates.option1SelectedBy = currentOption1SelectedBy.filter(id => id !== userId);
        }
        
        await setDoc(postRef, updates, { merge: true });
        console.log('Post updated successfully with option2');
      } catch (error) {
        console.error('Error updating post with option2:', error);
        throw error; 
      }

      console.log('Option 2 selected successfully');
    } catch (error) {
      console.error('Error selecting option 2:', error);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      
      if (error.code === 'permission-denied') {
        console.log('Permission denied, using local fallback for option2');
        setSelectedOptions(prev => {
          const newSelections = { ...prev };
          delete newSelections[postId];
          return newSelections;
        });
        
        handleOptionFallback(postId, 'option2');
        return;
      }
      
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
      
      setSelectedOptions(prev => {
        const newSelections = { ...prev };
        delete newSelections[postId];
        return newSelections;
      });
    } finally {
      setProcessingOptions(prev => {
        const newState = { ...prev };
        delete newState[postId];
        return newState;
      });
    }
  }, [selectedOptions, setSelectedOptions, setOptionAnimations, setPulseAnimations, auth.currentUser, testFirebaseConnection, processingOptions]);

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
            </View>
          </TouchableWithoutFeedback>

          {post.imageUrls.length > 1 && (
            <View style={styles.optionsContainer}>
              <Pressable 
                style={({ pressed }) => [
                  styles.optionButton,
                  selectedOptions[post.id] === 'option1' && styles.optionButtonSelected,
                  optionAnimations[post.id]?.option1 && styles.optionButtonPressed,
                  pulseAnimations[post.id]?.option1 && styles.optionButtonPulse,
                  pressed && styles.optionButtonPressed,
                  processingOptions[post.id] && styles.optionButtonDisabled
                ]}
                onPress={() => {
                  if (processingOptions[post.id]) {
                    console.log('Option 1 button is processing, ignoring press');
                    return;
                  }
                  console.log('Option 1 button pressed for post:', post.id);
                  console.log('Current selectedOptions state:', selectedOptions);
                  console.log('Current selection for this post:', selectedOptions[post.id]);
                  handleOption1Press(post);
                }}
                disabled={processingOptions[post.id]}
              >
                <Text style={[
                  styles.optionButtonText,
                  selectedOptions[post.id] === 'option1' && styles.optionButtonTextSelected
                ]}>
                  {selectedOptions[post.id] === 'option1' ? '✓ OPTION 1' : 'OPTION 1'}
                </Text>
              </Pressable>
              <Pressable 
                style={({ pressed }) => [
                  styles.optionButton,
                  selectedOptions[post.id] === 'option2' && styles.optionButtonSelected,
                  optionAnimations[post.id]?.option2 && styles.optionButtonPressed,
                  pulseAnimations[post.id]?.option2 && styles.optionButtonPulse,
                  pressed && styles.optionButtonPressed,
                  processingOptions[post.id] && styles.optionButtonDisabled
                ]}
                onPress={() => {
                  if (processingOptions[post.id]) {
                    console.log('Option 2 button is processing, ignoring press');
                    return;
                  }
                  console.log('Option 2 button pressed for post:', post.id);
                  console.log('Current selectedOptions state:', selectedOptions);
                  console.log('Current selection for this post:', selectedOptions[post.id]);
                  handleOption2Press(post);
                }}
                disabled={processingOptions[post.id]}
              >
                <Text style={[
                  styles.optionButtonText,
                  selectedOptions[post.id] === 'option2' && styles.optionButtonTextSelected
                ]}>
                  {selectedOptions[post.id] === 'option2' ? '✓ OPTION 2' : 'OPTION 2'}
                </Text>
              </Pressable>
            </View>
          )}
          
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
    optionAnimations,
    pulseAnimations,
    processingOptions,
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
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    marginHorizontal: 4,
    minWidth: 80,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 10,
    zIndex: 1001,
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
  optionButtonDisabled: {
    opacity: 0.5,
    backgroundColor: '#555',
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
    zIndex: 1000,
    elevation: 1000,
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

