import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Dimensions
} from 'react-native';
import { db, auth } from '../firebase';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  doc, 
  getDoc,
  updateDoc,
  arrayRemove,
  onSnapshot
} from 'firebase/firestore';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';

const { width } = Dimensions.get('window');

const formatPostDate = (createdAt) => {
  try {
    if (!createdAt) return 'Unknown date';
    
    if (createdAt.toDate) {
      return new Date(createdAt.toDate()).toLocaleDateString();
    }
    
    if (typeof createdAt === 'number') {
      return new Date(createdAt).toLocaleDateString();
    }
    
    if (typeof createdAt === 'string') {
      return new Date(createdAt).toLocaleDateString();
    }
    
    if (createdAt.seconds) {
      return new Date(createdAt.seconds * 1000).toLocaleDateString();
    }
    
    return 'Unknown date';
  } catch (error) {
    console.error('Error formatting date:', error, 'Date value:', createdAt);
    return 'Unknown date';
  }
};

export default function SavedPostsScreen() {
  const navigation = useNavigation();
  const [savedPosts, setSavedPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadSavedPosts = useCallback(async () => {
    try {
      if (!auth.currentUser) {
        setLoading(false);
        return;
      }

      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      const userData = userDoc.data();
      const savedPostIds = userData?.savedPosts || [];

      if (savedPostIds.length === 0) {
        setSavedPosts([]);
        setLoading(false);
        return;
      }

      const postsPromises = savedPostIds.map(async (postId) => {
        try {
          const postDoc = await getDoc(doc(db, 'posts', postId));
          if (postDoc.exists()) {
            const postData = { id: postId, ...postDoc.data() };
            console.log('Post date format for', postId, ':', postData.createdAt);
            return postData;
          }
          return null;
        } catch (error) {
          console.error('Error fetching post:', postId, error);
          return null;
        }
      });

      const posts = await Promise.all(postsPromises);
      const validPosts = posts.filter(post => post !== null);
      
      validPosts.sort((a, b) => {
        const aSavedDate = userData.savedPostsDates?.[a.id] || 0;
        const bSavedDate = userData.savedPostsDates?.[b.id] || 0;
        return bSavedDate - aSavedDate;
      });

      setSavedPosts(validPosts);
    } catch (error) {
      console.error('Error loading saved posts:', error);
      Alert.alert('Error', 'Failed to load saved posts');
    } finally {
      setLoading(false);
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadSavedPosts();
    setRefreshing(false);
  }, [loadSavedPosts]);

  useEffect(() => {
    loadSavedPosts();
  }, [loadSavedPosts]);

  useFocusEffect(
    useCallback(() => {
      if (!auth.currentUser) return;

      const userDocRef = doc(db, 'users', auth.currentUser.uid);
      const unsubscribe = onSnapshot(userDocRef, (doc) => {
        if (doc.exists()) {
          const userData = doc.data();
          const savedPostIds = userData?.savedPosts || [];
          
          if (savedPostIds.length === 0) {
            setSavedPosts([]);
            return;
          }

          const currentPostIds = savedPosts.map(post => post.id);
          const hasChanged = savedPostIds.length !== currentPostIds.length || 
            !savedPostIds.every(id => currentPostIds.includes(id));
          
          if (hasChanged) {
            loadSavedPosts();
          }
        }
      }, (error) => {
        console.error('Error listening to saved posts:', error);
      });

      return () => unsubscribe();
    }, [savedPosts, loadSavedPosts])
  );

  const handleUnsavePost = async (postId) => {
    try {
      if (!auth.currentUser) return;

      const userDocRef = doc(db, 'users', auth.currentUser.uid);
      await updateDoc(userDocRef, {
        savedPosts: arrayRemove(postId),
        [`savedPostsDates.${postId}`]: null
      });

      setSavedPosts(prev => prev.filter(post => post.id !== postId));
      
      Alert.alert('Success', 'Post removed from saved posts');
    } catch (error) {
      console.error('Error unsaving post:', error);
      Alert.alert('Error', 'Failed to remove post from saved posts');
    }
  };

  const handlePostPress = (post) => {
    navigation.navigate('PostDetail', { post });
  };

  const renderPost = ({ item: post }) => {
    const imageUrl = post.imageUrls?.[0] || post.imageUrl;
    
    return (
      <TouchableOpacity 
        style={styles.postCard}
        onPress={() => handlePostPress(post)}
        activeOpacity={0.8}
      >
        <View style={styles.postImageContainer}>
          <Image 
            source={{ uri: imageUrl }} 
            style={styles.postImage}
            defaultSource={require('../assets/default-avatar.png')}
          />
          <View style={styles.postOverlay}>
            <Text style={styles.postUsername}>{post.username?.toUpperCase() || 'USER'}</Text>
            <Text style={styles.postCaption} numberOfLines={2}>
              {post.caption || 'No caption'}
            </Text>
          </View>
        </View>
        
        <View style={styles.postActions}>
          <View style={styles.postInfo}>
            <Text style={styles.postDate}>
              {formatPostDate(post.createdAt)}
            </Text>
            <Text style={styles.postStats}>
              {post.imageUrls?.length > 1 ? `${post.imageUrls.length} photos` : '1 photo'}
            </Text>
          </View>
          
          <TouchableOpacity 
            style={styles.unsaveButton}
            onPress={() => handleUnsavePost(post.id)}
          >
            <Ionicons name="bookmark" size={20} color="#BC8F8F" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="bookmark-outline" size={80} color="#666" />
      <Text style={styles.emptyTitle}>No Saved Posts</Text>
      <Text style={styles.emptySubtitle}>
        Posts you bookmark will appear here
      </Text>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#BC8F8F" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Saved Posts</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#BC8F8F" />
          <Text style={styles.loadingText}>Loading saved posts...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#BC8F8F" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Saved Posts</Text>
        <View style={styles.placeholder} />
      </View>

      {/* Posts List */}
      <FlatList
        data={savedPosts}
        renderItem={renderPost}
        keyExtractor={(item) => item.id}
        numColumns={2}
        contentContainerStyle={styles.postsList}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#BC8F8F']}
            tintColor="#BC8F8F"
          />
        }
        ListEmptyComponent={renderEmptyState}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d0d0d',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
    backgroundColor: '#0d0d0d',
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 22,
    backgroundColor: 'rgba(188, 143, 143, 0.1)',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    flex: 1,
    textAlign: 'center',
    fontFamily: 'DMSans-Bold',
  },
  placeholder: {
    width: 44,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#BC8F8F',
    marginTop: 10,
    fontSize: 16,
    fontFamily: 'DMSans-Regular',
  },
  postsList: {
    padding: 10,
  },
  postCard: {
    flex: 1,
    margin: 5,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  postImageContainer: {
    position: 'relative',
    aspectRatio: 1,
  },
  postImage: {
    width: '100%',
    height: '100%',
  },
  postOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    padding: 10,
  },
  postUsername: {
    color: '#BC8F8F',
    fontSize: 12,
    fontWeight: 'bold',
    fontFamily: 'DMSans-Bold',
    marginBottom: 2,
  },
  postCaption: {
    color: '#fff',
    fontSize: 11,
    fontFamily: 'DMSans-Regular',
    lineHeight: 14,
  },
  postActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
  },
  postInfo: {
    flex: 1,
  },
  postDate: {
    color: '#666',
    fontSize: 10,
    fontFamily: 'DMSans-Regular',
    marginBottom: 2,
  },
  postStats: {
    color: '#BC8F8F',
    fontSize: 10,
    fontFamily: 'DMSans-Bold',
  },
  unsaveButton: {
    padding: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(188, 143, 143, 0.1)',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 20,
    marginBottom: 10,
    fontFamily: 'DMSans-Bold',
    textAlign: 'center',
  },
  emptySubtitle: {
    color: '#666',
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
    fontFamily: 'DMSans-Regular',
  },
});
