import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  FlatList, 
  StyleSheet, 
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  SafeAreaView,
  StatusBar,
  Image
} from 'react-native';
import { db, auth } from '../firebase';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  serverTimestamp,
  doc,
  getDoc,
  updateDoc
} from 'firebase/firestore';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';

export default function CommentsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { post } = route.params;
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [likedComments, setLikedComments] = useState(new Set());
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, 'comments'),
      where('postId', '==', post.id),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const fetchedComments = querySnapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data(),
        likes: doc.data().likes || 0,
        likedBy: doc.data().likedBy || []
      }));
      setComments(fetchedComments);
      
      const userLikedComments = new Set(
        fetchedComments
          .filter(comment => comment.likedBy.includes(auth.currentUser?.uid))
          .map(comment => comment.id)
      );
      setLikedComments(userLikedComments);
      
      setLoading(false);
    }, (error) => {
      console.error('Error fetching comments:', error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [post.id]);

  const handleCommentSubmit = async () => {
    if (!newComment.trim() || submitting) return;

    
    if (!auth.currentUser) {
      Alert.alert('Error', 'You must be logged in to comment');
      return;
    }

    setSubmitting(true);

    try {
      console.log('Submitting comment:', newComment);

      const postDoc = await getDoc(doc(db, 'posts', post.id));
      const postData = postDoc.data();
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      const userData = userDoc.data();

      const commentData = {
        postId: post.id,
        userId: auth.currentUser.uid,
        text: newComment.trim(),
        createdAt: serverTimestamp(),
        username: userData.username,
        userProfilePhoto: userData.profilePhoto || null,
        likes: 0,
        likedBy: []
      };

      const commentRef = await addDoc(collection(db, 'comments'), commentData);
      console.log('Comment added with text:', newComment);

      
      if (postData.userId !== auth.currentUser.uid) {
        const notificationData = {
          type: 'comment',
          fromUser: auth.currentUser.uid,
          fromUserName: userData.username,
          fromUserProfilePic: userData.profilePhoto || null,
          toUser: postData.userId,
          postId: post.id,
          postImage: postData.imageUrls?.[0] || postData.imageUrl,
          createdAt: serverTimestamp(),
          read: false,
          commentText: newComment.trim()
        };

        console.log('Creating notification with data:', notificationData);
        await addDoc(collection(db, 'notifications'), notificationData);
      }

      setNewComment('');
    } catch (error) {
      console.error('Error adding comment:', error);
      Alert.alert('Error', 'Failed to add comment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLikeComment = async (commentId) => {
    if (!auth.currentUser) {
      Alert.alert('Error', 'You must be logged in to like comments');
      return;
    }

    try {
      const commentRef = doc(db, 'comments', commentId);
      const commentDoc = await getDoc(commentRef);
      
      if (!commentDoc.exists()) return;

      const commentData = commentDoc.data();
      const isLiked = likedComments.has(commentId);
      const newLikedBy = isLiked 
        ? commentData.likedBy.filter(uid => uid !== auth.currentUser.uid)
        : [...commentData.likedBy, auth.currentUser.uid];

      await updateDoc(commentRef, {
        likedBy: newLikedBy,
        likes: newLikedBy.length
      });

      
      const newLikedComments = new Set(likedComments);
      if (isLiked) {
        newLikedComments.delete(commentId);
      } else {
        newLikedComments.add(commentId);
      }
      setLikedComments(newLikedComments);

    } catch (error) {
      console.error('Error liking comment:', error);
      Alert.alert('Error', 'Failed to like comment');
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#BC8F8F" />
          <Text style={styles.loadingText}>Loading comments...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView 
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : null}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#BC8F8F" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Comments</Text>
          <View style={styles.placeholder} />
        </View>

        {/* Comments List */}
        <FlatList
          data={comments}
          renderItem={({ item }) => (
            <View style={styles.commentContainer}>
              <View style={styles.commentContent}>
                <View style={styles.commentHeader}>
                  <View style={styles.userInfo}>
                    {item.userProfilePhoto ? (
                      <Image 
                        source={{ uri: item.userProfilePhoto }} 
                        style={styles.userAvatar}
                      />
                    ) : (
                      <View style={styles.userAvatarPlaceholder}>
                        <Ionicons name="person" size={16} color="#BC8F8F" />
                      </View>
                    )}
                    <Text style={styles.commentUser}>{item.username}</Text>
                  </View>
                  <TouchableOpacity 
                    onPress={() => handleLikeComment(item.id)}
                    style={styles.likeButton}
                  >
                    <Ionicons 
                      name={likedComments.has(item.id) ? 'heart' : 'heart-outline'}
                      size={18}
                      color={likedComments.has(item.id) ? '#BC8F8F' : '#666'}
                    />
                    {item.likes > 0 && (
                      <Text style={styles.likeCount}>{item.likes}</Text>
                    )}
                  </TouchableOpacity>
                </View>
                <Text style={styles.commentText}>{item.text}</Text>
                <Text style={styles.commentTime}>
                  {item.createdAt?.toDate ? 
                    new Date(item.createdAt.toDate()).toLocaleDateString() : 
                    'Just now'
                  }
                </Text>
              </View>
            </View>
          )}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.commentsList}
        />

        {/* Input Container */}
        <View style={styles.inputContainer}>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              value={newComment}
              onChangeText={setNewComment}
              placeholder="Add a comment..."
              placeholderTextColor="#666"
              multiline
              maxLength={500}
            />
            <TouchableOpacity 
              style={[
                styles.button, 
                (!newComment.trim() || submitting) && styles.buttonDisabled
              ]} 
              onPress={handleCommentSubmit}
              disabled={!newComment.trim() || submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Ionicons name="send" size={20} color="#fff" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d0d0d',
  },
  keyboardContainer: {
    flex: 1,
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
  
  commentsList: {
    paddingBottom: 20,
  },
  commentContainer: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
  },
  commentContent: {
    flex: 1,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  userAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 10,
  },
  userAvatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#333',
  },
  commentUser: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
    fontFamily: 'DMSans-Bold',
  },
  commentText: {
    color: '#fff',
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 5,
    fontFamily: 'DMSans-Regular',
  },
  commentTime: {
    color: '#666',
    fontSize: 12,
    fontFamily: 'DMSans-Regular',
  },
  likeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(188, 143, 143, 0.1)',
  },
  likeCount: {
    color: '#BC8F8F',
    marginLeft: 4,
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'DMSans-Bold',
  },
  
  inputContainer: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderTopWidth: 1,
    borderTopColor: '#1a1a1a',
    backgroundColor: '#0d0d0d',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#1a1a1a',
    borderRadius: 25,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#333',
  },
  input: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
    maxHeight: 100,
    paddingVertical: 8,
    fontFamily: 'DMSans-Regular',
  },
  button: {
    backgroundColor: '#BC8F8F',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
    shadowColor: '#BC8F8F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  buttonDisabled: {
    backgroundColor: '#444',
    shadowOpacity: 0,
    elevation: 0,
  },
});