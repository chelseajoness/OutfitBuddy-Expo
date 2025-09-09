import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';

const AllOccasionsScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { categories } = route.params;

  const handleOccasionPress = (category, seasonGroup) => {
    navigation.navigate('OccasionPosts', {
        categoryId: category.id,
        title: `${seasonGroup.season} ${category.title}`,
        type: category.type
      }
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>All Occasions</Text>
      </View>

      <ScrollView>
        {categories.map((seasonGroup) => (
          <View key={seasonGroup.season} style={styles.seasonSection}>
            <Text style={styles.seasonTitle}>{seasonGroup.season}</Text>
            <View style={styles.categoryGrid}>
              {seasonGroup.categories.map((category) => (
                <TouchableOpacity
                  key={category.id}
                  style={styles.categoryCard}
                  onPress={() => handleOccasionPress(category, seasonGroup)}
                >
                  <Text style={styles.categoryTitle}>{category.title}</Text>
                  <Text style={styles.categoryType}>{category.type}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d0d0d',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 0.5,
    borderBottomColor: '#333',
  },
  backButton: {
    marginRight: 15,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  seasonSection: {
    marginBottom: 20,
    padding: 15,
  },
  seasonTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 15,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  categoryCard: {
    width: '48%',
    backgroundColor: '#1a1a1a',
    borderRadius: 15,
    padding: 15,
    marginBottom: 15,
    height: 120,
    justifyContent: 'flex-end',
  },
  categoryTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  categoryType: {
    color: '#999',
    fontSize: 14,
  },
});

export default AllOccasionsScreen;