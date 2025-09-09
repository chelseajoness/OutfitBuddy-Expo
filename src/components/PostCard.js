import React from 'react';
import { View, Text, Image, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons, Feather, AntDesign } from '@expo/vector-icons';
import { format } from 'date-fns';

const PostCard = ({ post, onExpire, navigation }) => {
  const getUrgencyColor = () => {
    switch (post.urgency) {
      case 'urgent':
        return '#ff4444';
      case 'thisWeek':
        return '#ffbb33';
      case 'thisMonth':
        return '#00C851';
      case 'future':
        return '#33b5e5';
      default:
        return '#999';
    }
  };

  const getUrgencyLabel = () => {
    switch (post.urgency) {
      case 'urgent':
        return 'Urgent';
      case 'thisWeek':
        return 'This Week';
      case 'thisMonth':
        return 'This Month';
      case 'future':
        return 'Future';
      default:
        return '';
    }
  };

  const handlePostPress = () => {
    navigation.navigate('PostDetail', { post });
  };

  return (
    <TouchableOpacity style={styles.container} onPress={handlePostPress}>
      <View style={styles.header}>
        <View style={styles.userInfo}>
          <Image 
            source={{ uri: post.userProfilePic || 'default_profile_pic_url' }} 
            style={styles.profilePic} 
          />
          <Text style={styles.username}>{post.userName}</Text>
        </View>
        <View style={[styles.urgencyBadge, { backgroundColor: getUrgencyColor() }]}>
          <Text style={styles.urgencyText}>{getUrgencyLabel()}</Text>
        </View>
      </View>

      <Image source={{ uri: post.imageUrls[0] }} style={styles.postImage} />

      <View style={styles.footer}>
        <View style={styles.interactions}>
          <TouchableOpacity style={styles.interactionButton}>
            <AntDesign name="heart" size={24} color="#fff" />
            <Text style={styles.interactionText}>{post.likes || 0}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.interactionButton}>
            <Feather name="message-circle" size={24} color="#fff" />
            <Text style={styles.interactionText}>{post.comments?.length || 0}</Text>
          </TouchableOpacity>
        </View>

        {post.urgency === 'urgent' && (
          <TouchableOpacity 
            style={styles.resolveButton} 
            onPress={() => onExpire(post.id)}
          >
            <AntDesign name="checksquare" size={20} color="#fff" />
            <Text style={styles.resolveText}>Mark Resolved</Text>
          </TouchableOpacity>
        )}

        {post.expiryDate && (
          <Text style={styles.expiryDate}>
            Expires: {format(new Date(post.expiryDate), 'MMM dd, yyyy')}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    marginBottom: 15,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  profilePic: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
  },
  username: {
    color: '#fff',
    fontWeight: 'bold',
  },
  urgencyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 15,
  },
  urgencyText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  postImage: {
    width: '100%',
    height: 300,
    resizeMode: 'cover',
  },
  footer: {
    padding: 10,
  },
  interactions: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  interactionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 20,
  },
  interactionText: {
    color: '#fff',
    marginLeft: 5,
  },
  resolveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00C851',
    padding: 10,
    borderRadius: 5,
    alignSelf: 'flex-start',
  },
  resolveText: {
    color: '#fff',
    marginLeft: 5,
    fontWeight: 'bold',
  },
  expiryDate: {
    color: '#999',
    fontSize: 12,
    marginTop: 5,
  },
});

export default PostCard;