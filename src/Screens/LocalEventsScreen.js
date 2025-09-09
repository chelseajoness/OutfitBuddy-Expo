import React, { useState, useEffect } from 'react';
import {
  StyleSheet, View, Text, TouchableOpacity, Image, TextInput,
  SafeAreaView, Platform, StatusBar, Alert, FlatList
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { db } from '../firebase';

const LocalEventsScreen = () => {
  const navigation = useNavigation();
  const [userCity, setUserCity] = useState('Enter Your Location');
  const [userState, setUserState] = useState('Tap to Set');
  const [manualLocation, setManualLocation] = useState('');
  const [localPosts, setLocalPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(false);

  useEffect(() => {
    // Removed automatic location detection
  }, []);

  // Fetch posts from the same location
  const fetchLocalPosts = async (city, state) => {
    if (!city || city === 'Enter Your Location' || !state || state === 'Tap to Set') {
      setLocalPosts([]);
      return;
    }

    setPostsLoading(true);
    try {
      const location = `${city}, ${state}`;
      const postsQuery = query(
        collection(db, 'posts'),
        where('location', '==', location),
        orderBy('createdAt', 'desc'),
        limit(10)
      );
      
      const querySnapshot = await getDocs(postsQuery);
      const posts = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      setLocalPosts(posts);
      console.log(`📱 Found ${posts.length} posts from ${location}`);
    } catch (error) {
      console.error('Error fetching local posts:', error);
      setLocalPosts([]);
    } finally {
      setPostsLoading(false);
    }
  };

  // Simple function to fetch posts when location changes
  const handleLocationChange = async (city, state) => {
    await fetchLocalPosts(city, state);
  };



  const promptForManualLocation = () => {
    Alert.prompt(
      'Set Your Location',
      'Enter your city and state to find local events:\n\nExample: "Hattiesburg, MS"',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Set Location',
          onPress: (locationInput) => {
            if (locationInput && locationInput.trim()) {
              const locationParts = locationInput.trim().split(',').map(part => part.trim());
              const city = locationParts[0] || 'Unknown City';
              const state = locationParts[1] || 'Unknown State';
              
              console.log('📍 Location set:', { city, state });
              setUserCity(city);
              setUserState(state);
              setManualLocation(locationInput.trim());
              
                              // Fetch posts from the same location
              handleLocationChange(city, state);
            } else {
              Alert.alert('Invalid Input', 'Please enter a valid city and state (e.g., "Hattiesburg, MS").');
            }
          }
        }
      ],
      'plain-text',
      manualLocation || 'Hattiesburg, MS'
    );
  };







  const renderPost = ({ item }) => (
    <TouchableOpacity 
      style={styles.postCard}
      onPress={() => navigation.navigate('PostDetail', { post: JSON.stringify(item) })}
      activeOpacity={0.7}
    >
      <Image 
        source={{ uri: item.imageUrls?.[0] || item.imageUrl }} 
        style={styles.postImage}
        resizeMode="cover"
      />
      <View style={styles.postInfo}>
        <Text style={styles.postUsername}>{item.username}</Text>
        <Text style={styles.postCaption} numberOfLines={2}>{item.caption}</Text>
        <Text style={styles.postLocation}>
          <Ionicons name="location" size={14} color="#BC8F8F" />
          {item.location}
        </Text>
      </View>
    </TouchableOpacity>
  );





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
          <Text style={styles.headerTitle}>Local Events</Text>
          <View style={styles.placeholder} />
        </View>

        {/* Location Input */}
        <View style={styles.locationContainer}>
          <View style={styles.locationInfo}>
            <Ionicons name="location" size={24} color="#BC8F8F" />
            <Text style={styles.locationText} numberOfLines={2}>
              {userCity === 'Enter Your Location' ? 'Set Your Location to Find Local Events' : `${userCity}, ${userState}`}
            </Text>
          </View>
          <TouchableOpacity 
            style={styles.changeLocationButton}
            onPress={promptForManualLocation}
          >
            <Text style={styles.changeLocationText}>
              {userCity === 'Enter Your Location' ? 'Set Location' : 'Change Location'}
            </Text>
          </TouchableOpacity>
        </View>
        
        {/* Location Instructions */}
        {userCity === 'Enter Your Location' && (
          <View style={styles.locationNotice}>
            <Text style={styles.locationNoticeText}>
              📍 Enter your city and state to find posts from your area
            </Text>
          </View>
        )}

        {/* Local Posts Section */}
        {userCity !== 'Enter Your Location' && (
          <View style={styles.postsSection}>
            <Text style={styles.postsSectionTitle}>
              📱 Posts from {userCity}, {userState}
            </Text>
            {postsLoading ? (
              <View style={styles.loadingContainer}>
                <Text style={styles.loadingText}>Loading posts...</Text>
              </View>
            ) : localPosts.length > 0 ? (
              <FlatList
                data={localPosts}
                renderItem={renderPost}
                keyExtractor={item => item.id}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.postsList}
              />
            ) : (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No posts found from this location yet</Text>
                <Text style={styles.emptySubtext}>Be the first to post from {userCity}, {userState}!</Text>
              </View>
            )}
          </View>
        )}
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
    width: 34,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'rgba(188, 143, 143, 0.1)',
    margin: 20,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(188, 143, 143, 0.3)',
    minHeight: 80,
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
    marginRight: 15,
  },
  locationText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 10,
    flex: 1,
    lineHeight: 22,
  },
  changeLocationButton: {
    backgroundColor: '#BC8F8F',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 20,
    minWidth: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeLocationText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  locationNotice: {
    backgroundColor: 'rgba(255, 193, 7, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 193, 7, 0.3)',
    borderRadius: 10,
    padding: 15,
    marginHorizontal: 20,
    marginBottom: 20,
  },
  locationNoticeText: {
    color: '#FFC107',
    fontSize: 14,
    textAlign: 'center',
    fontWeight: '500',
  },




  postsSection: {
    marginHorizontal: 20,
    marginBottom: 20,
    marginTop: 10,
  },
  postsSectionTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
  },
  postsList: {
    paddingRight: 20,
  },
  postCard: {
    width: 200,
    backgroundColor: '#333',
    borderRadius: 15,
    marginRight: 15,
    overflow: 'hidden',
  },
  postImage: {
    width: '100%',
    height: 150,
    resizeMode: 'cover',
  },
  postInfo: {
    padding: 15,
  },
  postUsername: {
    color: '#BC8F8F',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 5,
  },
  postCaption: {
    color: '#fff',
    fontSize: 14,
    marginBottom: 8,
  },
  postLocation: {
    color: '#999',
    fontSize: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    fontSize: 16,
    marginTop: 15,
  },
  emptyContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    marginTop: 20,
  },
  emptyText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 10,
    textAlign: 'center',
  },
  emptySubtext: {
    color: '#999',
    fontSize: 14,
    textAlign: 'center',
  },
});

export default LocalEventsScreen;
