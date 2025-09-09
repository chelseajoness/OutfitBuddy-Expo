import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  Image, 
  StyleSheet, 
  ScrollView, 
  ActivityIndicator,
  TouchableOpacity,
  Linking,
  FlatList,
} from 'react-native';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { Ionicons, Feather, AntDesign } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';

const EventDetailsScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { eventId, isTicketmasterEvent, event: eventParam } = route.params;
  const [loading, setLoading] = useState(true);
  const [outfitPosts, setOutfitPosts] = useState([]);
  const [event, setEvent] = useState(null);

  useEffect(() => {
    const fetchEvent = async () => {
      try {
        if (isTicketmasterEvent === 'true') {
          // eventParam is already an object, no need to parse
          setEvent(eventParam);
        } else {
          const eventDoc = await getDoc(doc(db, 'events', eventId));
          if (eventDoc.exists()) {
            setEvent({ id: eventDoc.id, ...eventDoc.data() });
          }
        }
        await fetchOutfitPosts();
      } catch (error) {
        console.error('Error fetching event:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchEvent();
  }, [eventId, isTicketmasterEvent, eventParam]);

  const fetchOutfitPosts = async () => {
    try {
      const postsQuery = query(
        collection(db, 'posts'),
        where('eventId', '==', eventId)
      );
      const snapshot = await getDocs(postsQuery);
      const posts = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setOutfitPosts(posts);
    } catch (error) {
      console.error('Error fetching outfit posts:', error);
    }
  };

  const handlePostDetail = (post) => {
    navigation.navigate('PostDetail', { post: JSON.stringify(post) });
  };

  const handleAddPost = () => {
    navigation.navigate('AddPost', { event: JSON.stringify(event) });
  };

  const renderOutfitPost = ({ item }) => (
    <TouchableOpacity 
      style={styles.outfitPost}
      onPress={() => handlePostDetail(item)}
    >
      <Image source={{ uri: item.imageUrls[0] }} style={styles.outfitImage} />
      <Text style={styles.username}>{item.username}</Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3897f0" />
      </View>
    );
  }

  if (!event) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Event not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <TouchableOpacity 
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >
        <AntDesign name="arrowleft" size={24} color="#fff" />
      </TouchableOpacity>

      <Image 
        source={{ uri: isTicketmasterEvent ? event.imageUrl : event.images[0] }} 
        style={styles.image} 
      />

      <View style={styles.infoContainer}>
        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.type}>{event.type}</Text>
        
        {isTicketmasterEvent ? (
          // Ticketmaster event details
          <>
            <Text style={styles.location}>{`${event.venue} • ${event.city}, ${event.state}`}</Text>
            <Text style={styles.price}>{event.price}</Text>
            <View style={styles.actionButtons}>
              <TouchableOpacity 
                style={styles.actionButton}
                onPress={() => handleAddPost()}
              >
                <AntDesign name="camera" size={20} color="#fff" />
                <Text style={styles.actionButtonText}>Add Outfit</Text>
              </TouchableOpacity>

              {event.ticketUrl && (
                <TouchableOpacity 
                  style={styles.actionButton}
                  onPress={() => Linking.openURL(event.ticketUrl)}
                >
                  <Feather name="ticket" size={20} color="#fff" />
                  <Text style={styles.actionButtonText}>Get Tickets</Text>
                </TouchableOpacity>
              )}
            </View>
          </>
        ) : (
          // User-created event details
          <>
            <Text style={styles.location}>{event.location}</Text>
            {event.description && (
              <Text style={styles.description}>{event.description}</Text>
            )}
            <Text style={styles.createdBy}>Created by: {event.username}</Text>
            <Text style={styles.createdAt}>
              Created at: {event.createdAt.toDate().toLocaleString()}
            </Text>
          </>
        )}

        {/* Outfit Posts Section */}
        <View style={styles.outfitsSection}>
          <Text style={styles.sectionTitle}>Event Outfits</Text>
          <FlatList
            data={outfitPosts}
            renderItem={renderOutfitPost}
            keyExtractor={item => item.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.outfitsList}
            ListEmptyComponent={
              <Text style={styles.emptyText}>No outfit posts yet</Text>
            }
          />
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d0d0d',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0d0d0d',
  },
  image: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  infoContainer: {
    padding: 15,
  },
  title: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  type: {
    color: '#ccc',
    fontSize: 18,
    marginBottom: 5,
  },
  location: {
    color: '#999',
    fontSize: 16,
    marginBottom: 10,
  },
  description: {
    color: '#fff',
    fontSize: 16,
    marginBottom: 15,
  },
  createdBy: {
    color: '#999',
    fontSize: 14,
    marginBottom: 5,
  },
  createdAt: {
    color: '#999',
    fontSize: 14,
  },
  errorText: {
    color: '#fff',
    fontSize: 18,
    textAlign: 'center',
    marginTop: 20,
  },
  backButton: {
    position: 'absolute',
    top: 40,
    left: 15,
    padding: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 20,
    zIndex: 1,
  },
  
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginVertical: 20,
  },
  
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#8B4513',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 25,
  },
  
  actionButtonText: {
    color: '#fff',
    marginLeft: 10,
    fontSize: 16,
  },

  price: {
    color: '#4CAF50',
    fontSize: 18,
    fontWeight: 'bold',
    marginVertical: 10,
  },

  outfitsSection: {
    marginTop: 20,
  },

  sectionTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 15,
  },

  outfitsList: {
    paddingVertical: 10,
  },

  outfitPost: {
    marginRight: 15,
    alignItems: 'center',
  },

  outfitImage: {
    width: 120,
    height: 180,
    borderRadius: 10,
  },

  username: {
    color: '#fff',
    marginTop: 5,
  },

  emptyText: {
    color: '#999',
    fontSize: 16,
  },
});

export default EventDetailsScreen;