import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  SafeAreaView,
  Platform,
  StatusBar,
} from 'react-native';
import { db, auth } from '../firebase';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  updateDoc,
  doc,
  writeBatch,
} from 'firebase/firestore';
import { Ionicons, Feather, AntDesign } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

export default function NotificationsScreen() {
  const navigation = useNavigation();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth.currentUser) {
      console.log('No authenticated user');
      return;
    }

    const currentUserId = auth.currentUser.uid;
    console.log('Current user ID:', currentUserId);

    const q = query(
      collection(db, 'notifications'),
      where('toUser', '==', currentUserId),
      orderBy('createdAt', 'desc')
    );

    console.log('Setting up notifications query:', q);

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      console.log('Notifications snapshot received');
      console.log('Number of notifications:', snapshot.docs.length);
      
      const notificationsList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        timeAgo: formatTimeAgo(doc.data().createdAt?.toDate())
      }));

      setNotifications(notificationsList);
      setLoading(false);

      // Mark all unread notifications as read
      const batch = writeBatch(db);
      snapshot.docs.forEach(doc => {
        if (!doc.data().read) {
          batch.update(doc.ref, { read: true });
        }
      });
      await batch.commit();
    });

    return () => unsubscribe();
  }, []);

  const formatTimeAgo = (date) => {
    if (!date) return '';
    
    const seconds = Math.floor((new Date() - date) / 1000);
    
    if (seconds < 60) return 'just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
    return date.toLocaleDateString();
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'like':
        return <Ionicons name="heart" size={24} color="#BC8F8F" />;
      case 'dislike':
        return <Ionicons name="thumbs-down" size={24} color="#BC8F8F" />;
      case 'comment':
        return <Feather name="message-circle" size={24} color="#BC8F8F" />;
      case 'share':
        return <AntDesign name="sharealt" size={24} color="#BC8F8F" />;
      case 'report':
        return <Ionicons name="flag" size={24} color="#BC8F8F" />;
      default:
        return null;
    }
  };

  const getNotificationText = (notification) => {
    console.log('Getting notification text for:', notification);
    
    switch (notification.type) {
      case 'like':
        return 'liked your post';
      case 'dislike':
        return 'disliked your post';
      case 'comment':
        return notification.commentText ? 
          `commented: "${notification.commentText}"` : 
          'commented on your post';
      case 'share':
        return 'shared your post';
      case 'report':
        return 'reported your post';
      case 'follow':
        return 'started following you';
      default:
        return '';
    }
  };

  const renderNotification = ({ item }) => {
    console.log('Rendering notification with comment:', item.commentText);
    
    return (
      <TouchableOpacity 
        style={[styles.notificationItem, !item.read && styles.unreadNotification]}
        onPress={() => handleNotificationPress(item)}
      >
        <Image 
          source={item.fromUserProfilePic ? { uri: item.fromUserProfilePic } : require('../assets/default-avatar.png')}
          style={styles.profilePic}
        />
        <View style={styles.notificationContent}>
          <Text style={styles.notificationText}>
            <Text style={styles.username}>{item.fromUserName}</Text>
            {' '}{getNotificationText(item)}
          </Text>
          <Text style={styles.timeAgo}>{item.timeAgo}</Text>
        </View>
        {item.postImage && (
          <Image 
            source={{ uri: item.postImage }}
            style={styles.postThumbnail}
          />
        )}
      </TouchableOpacity>
    );
  };

  const handleNotificationPress = (notification) => {
    switch(notification.type) {
      case 'post':
        navigation.navigate('PostDetail', { postId: notification.postId });
        break;
      case 'profile':
        navigation.navigate('MainTabs');
        break;
      // Add other notification types as needed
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
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Notifications</Text>
          <View style={styles.placeholder} />
        </View>
        
        <FlatList
          data={notifications}
          renderItem={renderNotification}
          keyExtractor={item => item.id}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No notifications yet</Text>
            </View>
          }
        />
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
    fontSize: 24,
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
    backgroundColor: '#0d0d0d',
  },
  notificationItem: {
    flexDirection: 'row',
    padding: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#333',
    alignItems: 'center',
  },
  unreadNotification: {
    backgroundColor: '#1a1a1a',
  },
  notificationIcon: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  notificationContent: {
    flex: 1,
    marginRight: 12,
  },
  notificationText: {
    color: '#fff',
    fontSize: 14,
    flexShrink: 1,
  },
  username: {
    fontWeight: 'bold',
    color: '#fff',
  },
  timeAgo: {
    color: '#666',
    fontSize: 12,
    marginTop: 4,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyText: {
    color: '#666',
    fontSize: 16,
  },
  profilePic: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
  },
  postThumbnail: {
    width: 44,
    height: 44,
    borderRadius: 4,
  },
});