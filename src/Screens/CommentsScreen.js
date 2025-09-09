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
  Alert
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
    });

    return () => unsubscribe();
  }, [post.id]);

  const handleCommentSubmit = async () => {
    if (!newComment.trim()) return;

    // Check if user is authenticated
    if (!auth.currentUser) {
      Alert.alert('Error', 'You must be logged in to comment');
      return;
    }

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
        username: userData.username
      };

      const commentRef = await addDoc(collection(db, 'comments'), commentData);
      console.log('Comment added with text:', newComment);

      const notificationData = {
        type: 'comment',
        fromUser: auth.currentUser.uid,
        fromUserName: userData.username,
        fromUserProfilePic: userData.profilePicture || null,
        toUser: postData.userId,
        postId: post.id,
        postImage: postData.imageUrls[0],
        createdAt: serverTimestamp(),
        read: false,
        commentText: newComment.trim()
      };

      console.log('Creating notification with data:', notificationData);

      await addDoc(collection(db, 'notifications'), notificationData);

      setNewComment('');
    } catch (error) {
      console.error('Error adding comment:', error);
      Alert.alert('Error', 'Failed to add comment');
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#BC8F8F" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : null}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Comments</Text>
        <View style={styles.placeholder} />
      </View>
      <FlatList
        data={comments}
        renderItem={({ item }) => (
          <View style={styles.commentContainer}>
            <View style={styles.commentHeader}>
              <Text style={styles.commentUser}>{item.userName}</Text>
              <TouchableOpacity 
                onPress={() => handleLikeComment(item.id)}
                style={styles.likeButton}
              >
                <Ionicons 
                  name={likedComments.has(item.id) ? 'heart' : 'heart-outline'}
                  size={20}
                  color={likedComments.has(item.id) ? '#BC8F8F' : '#666'}
                />
                {item.likes > 0 && (
                  <Text style={styles.likeCount}>{item.likes}</Text>
                )}
              </TouchableOpacity>
            </View>
            <Text style={styles.commentText}>{item.text}</Text>
          </View>
        )}
        keyExtractor={item => item.id}
      />
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          value={newComment}
          onChangeText={setNewComment}
          placeholder="Add a comment..."
          placeholderTextColor="#666"
        />
        <TouchableOpacity 
          style={[styles.button, !newComment.trim() && styles.buttonDisabled]} 
          onPress={handleCommentSubmit}
          disabled={!newComment.trim()}
        >
          <Text style={styles.buttonText}>Post</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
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
    borderBottomColor: '#333',
    backgroundColor: '#0d0d0d',
  },
  backButton: {
    padding: 5,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    flex: 1,
    textAlign: 'center',
  },
  placeholder: {
    width: 34, // Same width as back button for centering
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  commentContainer: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  commentUser: {
    color: '#fff',
    fontWeight: 'bold',
  },
  commentText: {
    color: '#fff',
    marginTop: 5,
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: '#222',
    backgroundColor: '#0d0d0d',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 20,
    padding: 10,
    marginRight: 10,
    color: '#fff',
    backgroundColor: '#1a1a1a',
  },
  button: {
    backgroundColor: '#BC8F8F',
    padding: 10,
    borderRadius: 20,
    justifyContent: 'center',
    minWidth: 60,
    alignItems: 'center',
  },
  buttonDisabled: {
    backgroundColor: '#444',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  likeButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  likeCount: {
    color: '#666',
    marginLeft: 5,
    fontSize: 12,
  },
});