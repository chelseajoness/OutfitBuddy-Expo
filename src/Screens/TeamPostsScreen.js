import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  FlatList,
  SafeAreaView,
} from 'react-native';
import { Ionicons, Feather } from '@expo/vector-icons';
import { collection, query, orderBy, onSnapshot, where } from 'firebase/firestore';
import { db, auth } from '../firebase';
import PostItem from '../components/PostItem'; // You'll need to create this component
import { useNavigation, useRoute } from '@react-navigation/native';

const teamLogos = {
    // SEC
    'alabama': require('../assets/teamLogos/alabama.png'),
    'arkansas': require('../assets/teamLogos/arkansas.png'),
    'auburn': require('../assets/teamLogos/auburn.png'),
    'florida': require('../assets/teamLogos/florida.png'),
    'georgia': require('../assets/teamLogos/georgia.png'),
    'kentucky': require('../assets/teamLogos/kentucky.png'),
    'lsu': require('../assets/teamLogos/lsu.png'),
    'mississippi': require('../assets/teamLogos/ole miss.png'),
    'mississippi-state': require('../assets/teamLogos/ms state.png'),
    'missouri': require('../assets/teamLogos/missouri.png'),
    'south-carolina': require('../assets/teamLogos/south carolina.png'),
    'tennessee': require('../assets/teamLogos/tennessee.png'),
    'texas-am': require('../assets/teamLogos/texas am.png'),
    'vanderbilt': require('../assets/teamLogos/vanderbilt.png'),
  
    // Big Ten
    'illinois': require('../assets/teamLogos/illinois fighting.png'),
    'indiana': require('../assets/teamLogos/indiana.png'),
    'iowa': require('../assets/teamLogos/iowa.png'),
    'maryland': require('../assets/teamLogos/maryland.png'),
    'michigan': require('../assets/teamLogos/michigan.png'),
    'michigan-state': require('../assets/teamLogos/michigan state.png'),
    'minnesota': require('../assets/teamLogos/minnesota golden.png'),
    'nebraska': require('../assets/teamLogos/nebraska.png'),
    'northwestern': require('../assets/teamLogos/northwestern.png'),
    'ohio-state': require('../assets/teamLogos/ohio.png'),
    'penn-state': require('../assets/teamLogos/pen.png'),
    'purdue': require('../assets/teamLogos/purdue.png'),
    'rutgers': require('../assets/teamLogos/rutgers.png'),
    'wisconsin': require('../assets/teamLogos/wisconsin.png'),
  
    // Big 12
    'baylor': require('../assets/teamLogos/baylor.png'),
    'byu': require('../assets/teamLogos/byu.png'),
    'central-florida': require('../assets/teamLogos/ucf.png'),
    'cincinnati': require('../assets/teamLogos/cincinnati.png'),
    'houston': require('../assets/teamLogos/houston.png'),
    'iowa-state': require('../assets/teamLogos/iowastate.png'),
    'kansas': require('../assets/teamLogos/kansas.png'),
    'kansas-state': require('../assets/teamLogos/kansasstate.png'),
    'oklahoma-state': require('../assets/teamLogos/oklahomastate.png'),
    'tcu': require('../assets/teamLogos/tcu.png'),
    'texas': require('../assets/teamLogos/texaslonghorns.png'),
    'texas-tech': require('../assets/teamLogos/texastech.png'),
    'west-virginia': require('../assets/teamLogos/westvirginia.png'),
    
    // ACC
    'boston-college': require('../assets/teamLogos/bostoncollege.png'),
    'clemson': require('../assets/teamLogos/clemson.png'),
    'duke': require('../assets/teamLogos/duke.png'),
    'florida-state': require('../assets/teamLogos/floridastate.png'),
    'georgia-tech': require('../assets/teamLogos/georgiatech.png'),
    'louisville': require('../assets/teamLogos/louisville.png'),
    'miami': require('../assets/teamLogos/miamihurricanes.png'),
    'north-carolina': require('../assets/teamLogos/northcarolina.png'),
    'nc-state': require('../assets/teamLogos/ncstate.png'),
    'pitt': require('../assets/teamLogos/pitt.png'),
    'syracuse': require('../assets/teamLogos/syracuse.png'),
    'virginia': require('../assets/teamLogos/virginia.png'),
    'virginia-tech': require('../assets/teamLogos/virginiatech.png'),
    'wake-forest': require('../assets/teamLogos/wakeforest.png'),
    
    // Pac-12
    'arizona': require('../assets/teamLogos/arizona.png'),
    'arizona-state': require('../assets/teamLogos/arizonastate.png'),
    'california': require('../assets/teamLogos/california.png'),
    'colorado': require('../assets/teamLogos/colorado.png'),
    'oregon': require('../assets/teamLogos/oregon.png'),
    'oregon-state': require('../assets/teamLogos/oregonstate.png'),
    'stanford': require('../assets/teamLogos/stanford.png'),
    'ucla': require('../assets/teamLogos/ucla.png'),
    'usc': require('../assets/teamLogos/usc.png'),
    'utah': require('../assets/teamLogos/utah.png'),
    'washington': require('../assets/teamLogos/washington.png'),
    'washington-state': require('../assets/teamLogos/washingtonstate.png'),
  };
export default function TeamPostsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { teamId, title, type } = route.params;
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const postsRef = collection(db, 'posts');
    const q = query(
      postsRef,
      where('teamId', '==', teamId),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const postsList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setPosts(postsList);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [teamId]);

  const handlePostPress = (post) => {
    navigation.navigate('PostDetail', { post: JSON.stringify(post) });
  };

  const handleAddPost = () => {
    navigation.navigate('AddPost', { teamId });
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => navigation.goBack()} 
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>{title}</Text>
          <Text style={styles.headerSubtitle}>{type}</Text>
        </View>
      </View>

      {/* Team Logo */}
      <View style={styles.logoContainer}>
        <Image
          source={teamLogos[teamId]}
          style={styles.teamLogo}
          resizeMode="contain"
        />
      </View>

      {/* Posts List */}
      <FlatList
        data={posts}
        renderItem={({ item }) => (
          <PostItem
            post={item}
            onPress={() => handlePostPress(item)}
          />
        )}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.postsList}
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No posts yet. Be the first to post!</Text>
          </View>
        )}
      />

      {/* Add Post Button */}
      <TouchableOpacity 
        style={styles.addButton} 
        onPress={handleAddPost}
      >
        <Feather name="plus-circle" size={24} color="#fff" />
      </TouchableOpacity>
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
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    marginRight: 15,
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    color: '#BC8F8F',
    fontSize: 16,
  },
  logoContainer: {
    height: 150,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 20,
  },
  teamLogo: {
    width: '100%',
    height: '100%',
  },
  postsList: {
    padding: 15,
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
    textAlign: 'center',
  },
  addButton: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#BC8F8F',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
});