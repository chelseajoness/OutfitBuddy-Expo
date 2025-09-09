import React from 'react';
import { View, Text, Image, StyleSheet, TouchableOpacity } from 'react-native';

const EventItem = ({ event, navigation }) => {
  return (
    <TouchableOpacity 
      style={styles.container} 
      onPress={() => navigation.navigate('EventDetails', { eventId: event.id })}
    >
      {event.images && event.images.length > 0 ? (
        <Image source={{ uri: event.images[0] }} style={styles.image} />
      ) : (
        <View style={[styles.image, styles.placeholderImage]} />
      )}
      <View style={styles.infoContainer}>
        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.type}>{event.type}</Text>
        {event.location && <Text style={styles.location}>{event.location}</Text>}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    borderRadius: 10,
    padding: 10,
    marginVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  image: {
    width: 80,
    height: 80,
    borderRadius: 25,
    marginRight: 10,
  },
  placeholderImage: {
    backgroundColor: '#2c2c2c',
  },
  infoContainer: {
    marginLeft: 10,
    flex: 1,
  },
  title: {
    color: 'black',
    fontSize: 18,
    fontWeight: 'bold',
  },
  type: {
    color: 'black',
    fontSize: 14,
    marginTop: 4,
  },
  location: {
    color: 'black',
    fontSize: 12,
    marginTop: 4,
  },
});

export default EventItem;