import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { useWindowDimensions } from 'react-native';
import { Ionicons, Feather, AntDesign } from '@expo/vector-icons';
import { doc, updateDoc, getDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db, auth } from '../firebase';



// Helper function to format time
const formatTime = (timestamp) => {
  if (!timestamp) return '';

  const now = new Date();
  const date = timestamp.toDate();
  const diffInSeconds = Math.floor((now - date) / 1000);

  if (diffInSeconds < 60) {
    return 'just now';
  } else if (diffInSeconds < 3600) {
    const minutes = Math.floor(diffInSeconds / 60);
    return `${minutes}m ago`;
  } else if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600);
    return `${hours}h ago`;
  } else if (diffInSeconds < 604800) {
    const days = Math.floor(diffInSeconds / 86400);
    return `${days}d ago`;
  } else {
    return date.toLocaleDateString();
  }
};


export default function PostItem({ post, onPress }) {
  const { width } = useWindowDimensions();
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(post.likes || 0);
  const [showOptions, setShowOptions] = useState(false);

  useEffect(() => {
    checkIfLiked();
  }, []);

  const checkIfLiked = async () => {
    if (!auth.currentUser) return;
    
    const postRef = doc(db, 'posts', post.id);
    const postDoc = await getDoc(postRef);
    const likedBy = postDoc.data()?.likedBy || [];
    setLiked(likedBy.includes(auth.currentUser.uid));
  };

  const handleLike = async () => {
    if (!auth.currentUser) return;

    const postRef = doc(db, 'posts', post.id);
    const newLiked = !liked;
    
    try {
      await updateDoc(postRef, {
        likes: newLiked ? likesCount + 1 : likesCount - 1,
        likedBy: newLiked 
          ? arrayUnion(auth.currentUser.uid)
          : arrayRemove(auth.currentUser.uid)
      });
      
      setLiked(newLiked);
      setLikesCount(newLiked ? likesCount + 1 : likesCount - 1);
    } catch (error) {
      console.error('Error updating like:', error);
    }
  };

  return (
    <TouchableOpacity 
      style={styles.container}
      onPress={onPress}
      activeOpacity={0.9}
    >
      {/* User Info */}
      <View style={styles.header}>
        <View style={styles.userInfo}>
          <View style={styles.userAvatar}>
            <Text style={styles.avatarText}>
              {post.userName ? post.userName[0].toUpperCase() : '?'}
            </Text>
          </View>
          <View>
            <Text style={styles.userName}>{post.userName}</Text>
            <Text style={styles.timeAgo}>{formatTime(post.createdAt)}</Text>
          </View>
        </View>
        <TouchableOpacity 
          style={styles.optionsButton}
          onPress={() => setShowOptions(!showOptions)}
        >
          <Ionicons name="ellipsis-vertical" size={20} color="#666" />
        </TouchableOpacity>
      </View>

      {/* Post Content */}
      <Text style={styles.content}>{post.content}</Text>

      {/* Post Image (if any) */}
      {post.image && (
        <Image 
          source={{ uri: post.image }} 
          style={[
            styles.image,
            {
              width: width - 60,
              height: (width - 60) * 0.75,
            }
          ]}
          resizeMode="cover"
        />
      )}

      {/* Interaction Bar */}
      <View style={styles.interactionBar}>
        <TouchableOpacity 
          style={styles.interactionButton}
          onPress={handleLike}
        >
          <AntDesign 
            name={liked ? 'heart' : 'hearto'} 
            size={20} 
            color={liked ? '#BC8F8F' : '#666'}
          />
          <Text style={[styles.interactionText, liked && styles.likedText]}>
            {likesCount} {likesCount === 1 ? 'Like' : 'Likes'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.interactionButton}
          onPress={onPress}
        >
          <Feather name="message-circle" size={20} color="#666" />
          <Text style={styles.interactionText}>
            {post.comments?.length || 0} Comments
          </Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1a1a1a',
    borderRadius: 15,
    marginBottom: 15,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#BC8F8F',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  avatarText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  userName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  timeAgo: {
    color: '#666',
    fontSize: 12,
  },
  optionsButton: {
    padding: 5,
  },
  content: {
    color: '#fff',
    fontSize: 16,
    marginBottom: 10,
    lineHeight: 22,
  },
  image: {
    borderRadius: 10,
    marginBottom: 10,
  },
  interactionBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: '#333',
    paddingTop: 10,
    marginTop: 5,
  },
  interactionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 5,
  },
  interactionText: {
    color: '#666',
    marginLeft: 5,
    fontSize: 14,
  },
  likedText: {
    color: '#BC8F8F',
  },
}); 