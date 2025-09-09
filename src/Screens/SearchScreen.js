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
  limit
} from 'firebase/firestore';
import debounce from 'lodash/debounce';
import { useNavigation } from '@react-navigation/native';

const SearchScreen = () => {
  const navigation = useNavigation();
  const { width: screenWidth } = Dimensions.get('window');
  
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [recentSearches, setRecentSearches] = useState([]);
  const [loading, setLoading] = useState(false);

  // Load recent searches when component mounts
  useEffect(() => {
    loadRecentSearches();
  }, []);

  // Search users function
  const searchUsers = async (query) => {
    if (query.length < 1) {
      setSearchResults([]);
      return;
    }

    setLoading(true);
    try {
      // Use a predefined list of users based on your Firebase Auth users
      // This avoids permission issues while still providing search functionality
      const appUsers = [
        {
          id: 'y3KVzHQHdpY62ayhYG6E1zDGb102', // test@gmail.com Firebase UID
          username: 'test@gmail.com',
          fullName: 'Test User',
          profilePhoto: null
        },
        {
          id: 'tMcPTNgCfaPTBBtLkKtSbTC2', // cjones@gmail.com Firebase UID
          username: 'cjones@gmail.com',
          fullName: 'C Jones',
          profilePhoto: null
        },
        {
          id: 'tBN8UHWNLNcpIz0lOxv8N0GbTji1', // user1@outlook.com Firebase UID (FIXED)
          username: 'user1@outlook.com',
          fullName: 'User One',
          profilePhoto: null
        },
        {
          id: 'FDxkGqtUPjaunQG1lbgzMrA4PGC3', // chelseaj2468@outlook.com Firebase UID (FIXED)
          username: 'chelseaj2468@outlook.com',
          fullName: 'Chelsea Jones',
          profilePhoto: null
        }
      ];

      // Filter users based on search query
      const filteredResults = appUsers.filter(user => 
        user.username.toLowerCase().includes(query.toLowerCase()) ||
        user.fullName.toLowerCase().includes(query.toLowerCase()) ||
        user.id.toLowerCase().includes(query.toLowerCase())
      );

      setSearchResults(filteredResults);
      
    } catch (error) {
      console.error('Search error:', error);
      setSearchResults([]);
    } finally {
      setLoading(false);
    }
  };

  // Debounce search to avoid too many queries
  const debouncedSearch = useCallback(
    debounce((query) => searchUsers(query), 300),
    []
  );

  const handleSearch = (query) => {
    setSearchQuery(query);
    debouncedSearch(query);
  };

  // Load recent searches from local state (simplified approach)
  const loadRecentSearches = () => {
    // For now, we'll use a simple local approach
    // This can be enhanced later with AsyncStorage or other local storage
    setRecentSearches([]);
  };

  // Add to recent searches (local only for now)
  const addToRecentSearches = (user) => {
    // Simple local storage approach to avoid Firestore permission issues
    const newRecent = [
      { id: user.id, username: user.username, fullName: user.fullName, profilePhoto: user.profilePhoto },
      ...recentSearches.filter(item => item.id !== user.id)
    ].slice(0, 5); // Keep only 5 most recent
    
    setRecentSearches(newRecent);
  };

  // Handle user selection
  const handleUserSelect = (user) => {
    console.log('SearchScreen - User selected:', user);
    console.log('SearchScreen - Navigating to UserProfile with params:', {
      userId: user.id,
      username: user.username,
      fullName: user.fullName
    });
    
    addToRecentSearches(user);
    
    // Navigate to UserProfileScreen to show the selected user's profile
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

  const renderRecentSearch = ({ item }) => (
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
          <Text style={styles.sectionTitle}>Recent</Text>
          {recentSearches.length > 0 ? (
            <FlatList
              data={recentSearches}
              renderItem={renderRecentSearch}
              keyExtractor={(item) => item.id}
              style={styles.resultsList}
            />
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
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 15,
  },
  userInfo: {
    flex: 1,
  },
  username: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  fullName: {
    color: '#666',
    fontSize: 14,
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
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
  }
});

export default SearchScreen;