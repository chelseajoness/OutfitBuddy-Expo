import React, { useState, useCallback, useEffect } from 'react';
import { 
  View, 
  TextInput, 
  FlatList, 
  Text, 
  StyleSheet, 
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Dimensions,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { db, auth } from '../firebase';
import {
  collection,
  query as firestoreQuery,
  where,
  getDocs,
  limit,
  getDoc,
  doc
} from 'firebase/firestore';
import debounce from 'lodash/debounce';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SearchScreen = () => {
  const navigation = useNavigation();
  const { width: screenWidth } = Dimensions.get('window');
  
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [recentSearches, setRecentSearches] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      await loadRecentSearches();
    };
    loadData();
  }, []);

  const discoverUsers = async () => {
    try {
      const discoveredUsers = new Set();
      
      const notificationsQuery = firestoreQuery(
        collection(db, 'notifications'),
        where('toUser', '==', auth.currentUser?.uid),
        limit(50)
      );
      
      const notificationsSnapshot = await getDocs(notificationsQuery);
      notificationsSnapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.fromUser && data.fromUserName) {
          discoveredUsers.add(JSON.stringify({
            id: data.fromUser,
            username: data.fromUserName,
            fullName: data.fromUserName,
            profilePhoto: data.fromUserProfilePic
          }));
        }
      });
      
      const postsQuery = firestoreQuery(
        collection(db, 'posts'),
        limit(50)
      );
      
      const postsSnapshot = await getDocs(postsQuery);
      postsSnapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.userId && data.username) {
          discoveredUsers.add(JSON.stringify({
            id: data.userId,
            username: data.username,
            fullName: data.username,
            profilePhoto: data.userProfileImage
          }));
        }
      });
      
      const usersArray = Array.from(discoveredUsers).map(userStr => JSON.parse(userStr));
      console.log('Discovered users:', usersArray.length);
      
      return usersArray;
    } catch (error) {
      console.error('Error discovering users:', error);
      return [];
    }
  };

  useFocusEffect(
    useCallback(() => {
      const reloadRecentSearches = async () => {
        await loadRecentSearches();
      };
      reloadRecentSearches();
      
      console.log('Search screen focused, recent searches count:', recentSearches.length);
      
      return () => {
      };
    }, [])
  );

  const searchUsers = async (query) => {
    if (query.length < 1) {
      setSearchResults([]);
      return;
    }

    setLoading(true);
    try {
      console.log('Searching for users with query:', query);
      
      let searchResults = [];
      
      try {
        const usernameQuery = firestoreQuery(
          collection(db, 'users'),
          where('username', '>=', query.toLowerCase()),
          where('username', '<=', query.toLowerCase() + '\uf8ff'),
          limit(20)
        );
        
        const usernameSnapshot = await getDocs(usernameQuery);
        const usernameResults = usernameSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        
        console.log('Username search results:', usernameResults.length);
        searchResults = [...searchResults, ...usernameResults];
        
        const fullNameQuery = firestoreQuery(
          collection(db, 'users'),
          where('fullName', '>=', query),
          where('fullName', '<=', query + '\uf8ff'),
          limit(20)
        );
        
        const fullNameSnapshot = await getDocs(fullNameQuery);
        const fullNameResults = fullNameSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        
        console.log('Full name search results:', fullNameResults.length);
        searchResults = [...searchResults, ...fullNameResults];
        
      } catch (dbError) {
        console.log('Database search failed, trying alternative approach:', dbError.message);
        
        try {
          const notificationsQuery = firestoreQuery(
            collection(db, 'notifications'),
            where('fromUserName', '>=', query),
            where('fromUserName', '<=', query + '\uf8ff'),
            limit(10)
          );
          
          const notificationsSnapshot = await getDocs(notificationsQuery);
          const notificationUsers = notificationsSnapshot.docs.map(doc => {
            const data = doc.data();
            return {
              id: data.fromUser,
              username: data.fromUserName,
              fullName: data.fromUserName, 
              profilePhoto: data.fromUserProfilePic
            };
          });
          
          console.log('Notification search results:', notificationUsers.length);
          searchResults = [...searchResults, ...notificationUsers];
          
        } catch (notificationError) {
          console.log('Notification search also failed:', notificationError.message);
        }
      }
      
      if (searchResults.length === 0) {
        console.log('No database results, trying user discovery...');
        const discoveredUsers = await discoverUsers();
        const discoveredFiltered = discoveredUsers.filter(user => 
          (user.username && user.username.toLowerCase().includes(query.toLowerCase())) ||
          (user.fullName && user.fullName.toLowerCase().includes(query.toLowerCase()))
        );
        searchResults = [...searchResults, ...discoveredFiltered];
        console.log('Discovered users matching query:', discoveredFiltered.length);
      }
      
      const uniqueResults = searchResults.reduce((acc, current) => {
        const existingUser = acc.find(user => user.id === current.id);
        if (!existingUser) {
          acc.push(current);
        }
        return acc;
      }, []);
      
      const filteredResults = uniqueResults.filter(user => 
        (user.username && user.username.toLowerCase().includes(query.toLowerCase())) ||
        (user.fullName && user.fullName.toLowerCase().includes(query.toLowerCase()))
      );
      
      console.log('Final search results:', filteredResults.length);
      setSearchResults(filteredResults);
      
    } catch (error) {
      console.error('Search error:', error);
      setSearchResults([]);
    } finally {
      setLoading(false);
    }
  };

  const debouncedSearch = useCallback(
    debounce((query) => searchUsers(query), 300),
    []
  );

  const handleSearch = (query) => {
    setSearchQuery(query);
    debouncedSearch(query);
  };

  const loadRecentSearches = async () => {
    try {
      const stored = await AsyncStorage.getItem('recentSearches');
      console.log('Loading recent searches from storage:', stored);
      if (stored) {
        const recentSearches = JSON.parse(stored);
        console.log('Setting recent searches state:', recentSearches);
        setRecentSearches(recentSearches);
      } else {
        console.log('No stored recent searches found');
      }
    } catch (error) {
      console.error('Error loading recent searches:', error);
    }
  };

  const addToRecentSearches = async (user) => {
    try {
      let profilePhoto = user.profilePhoto;
      if (!profilePhoto) {
        try {
          const userDoc = await getDoc(doc(db, 'users', user.id));
          if (userDoc.exists()) {
            const userData = userDoc.data();
            profilePhoto = userData.profilePhoto || null;
          }
        } catch (error) {
          console.error('Error fetching user profile photo:', error);
        }
      }

      const newRecent = [
        { id: user.id, username: user.username, fullName: user.fullName, profilePhoto: profilePhoto },
        ...recentSearches.filter(item => item.id !== user.id)
      ].slice(0, 5); 
      
      setRecentSearches(newRecent);
      await AsyncStorage.setItem('recentSearches', JSON.stringify(newRecent));
    } catch (error) {
      console.error('Error saving recent searches:', error);
    }
  };

  const deleteRecentSearch = async (userId) => {
    try {
      const newRecent = recentSearches.filter(item => item.id !== userId);
      setRecentSearches(newRecent);
      await AsyncStorage.setItem('recentSearches', JSON.stringify(newRecent));
    } catch (error) {
      console.error('Error deleting recent search:', error);
    }
  };

  const clearAllRecentSearches = async () => {
    Alert.alert(
      'Clear Recent Searches',
      'Are you sure you want to clear all recent searches?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              setRecentSearches([]);
              await AsyncStorage.removeItem('recentSearches');
            } catch (error) {
              console.error('Error clearing recent searches:', error);
            }
          }
        }
      ]
    );
  };

  const handleUserSelect = (user) => {
    console.log('SearchScreen - User selected:', user);
    console.log('SearchScreen - Navigating to UserProfile with params:', {
      userId: user.id,
      username: user.username,
      fullName: user.fullName
    });
    
    addToRecentSearches(user);
    
    navigation.navigate('UserProfile', {
      userId: user.id,
      username: user.username,
      fullName: user.fullName
    });
  };

  const renderSearchResult = ({ item }) => (
    <TouchableOpacity 
      style={styles.resultItem}
      onPress={() => handleUserSelect(item)}
    >
      <Image 
        source={{ uri: item.profilePhoto }} 
        style={styles.avatar}
        defaultSource={require('../assets/default-avatar.png')}
      />
      <View style={styles.userInfo}>
        <Text style={styles.username}>{item.username}</Text>
        <Text style={styles.fullName}>{item.fullName}</Text>
      </View>
    </TouchableOpacity>
  );

  const renderRecentSearch = ({ item }) => {
    console.log('Rendering recent search item:', item.username);
    return (
      <View style={styles.resultItem}>
        <TouchableOpacity 
          style={styles.resultContent}
          onPress={() => handleUserSelect(item)}
        >
          <Image 
            source={{ uri: item.profilePhoto }} 
            style={styles.avatar}
            defaultSource={require('../assets/default-avatar.png')}
          />
          <View style={styles.userInfo}>
            <Text style={styles.username}>{item.username}</Text>
            <Text style={styles.fullName}>{item.fullName}</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.deleteButton}
          onPress={() => deleteRecentSearch(item.id)}
        >
          <Ionicons name="close" size={20} color="#666" />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.searchBar}>
        <Ionicons name="search" size={20} color="#999" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search"
          placeholderTextColor="#999"
          value={searchQuery}
          onChangeText={handleSearch}
          autoCapitalize="none"
        />
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#BC8F8F" style={styles.loader} />
      ) : searchQuery.length > 0 ? (
        <FlatList
          data={searchResults}
          renderItem={renderSearchResult}
          keyExtractor={(item) => item.id}
          style={styles.resultsList}
        />
      ) : (
        <View>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent</Text>
            {recentSearches.length > 0 && (
              <TouchableOpacity 
                style={styles.clearAllButton}
                onPress={clearAllRecentSearches}
              >
                <Text style={styles.clearAllText}>Clear All</Text>
              </TouchableOpacity>
            )}
          </View>
          {recentSearches.length > 0 ? (
              <View style={styles.resultsList}>
                {recentSearches.map((item, index) => (
                  <View key={item.id || index} style={styles.resultItem}>
                    <TouchableOpacity 
                      style={styles.resultContent}
                      onPress={() => handleUserSelect(item)}
                    >
                      <Image 
                        source={{ uri: item.profilePhoto }} 
                        style={styles.avatar}
                        defaultSource={require('../assets/default-avatar.png')}
                      />
                      <View style={styles.userInfo}>
                        <Text style={styles.username}>{item.username}</Text>
                        <Text style={styles.fullName}>{item.fullName}</Text>
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={styles.deleteButton}
                      onPress={() => deleteRecentSearch(item.id)}
                    >
                      <Ionicons name="close" size={20} color="#666" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateText}>No recent searches</Text>
                <Text style={styles.emptyStateSubtext}>Search for users to see them here</Text>
              </View>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d0d0d',
    paddingTop: 20,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1f1f1f',
    borderRadius: 10,
    margin: 10,
    marginTop: 50,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
    paddingVertical: 10,
    paddingLeft: 10,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#2a2a2a',
    backgroundColor: '#1a1a1a',
    minHeight: 60,
  },
  resultContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  deleteButton: {
    padding: 8,
    marginLeft: 8,
    borderRadius: 15,
    backgroundColor: '#2a2a2a',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  clearAllButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  clearAllText: {
    color: '#BC8F8F',
    fontSize: 14,
    fontWeight: '500',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  userInfo: {
    flex: 1,
  },
  username: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  fullName: {
    color: '#999',
    fontSize: 13,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    padding: 15,
  },
  loader: {
    marginTop: 20,
  },
  resultsList: {
    flex: 1,
    maxHeight: 300,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  emptyStateText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  emptyStateSubtext: {
    color: '#BC8F8F',
    fontSize: 14,
    textAlign: 'center',
  }
});

export default SearchScreen;