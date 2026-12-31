
import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  FlatList, StyleSheet, ActivityIndicator,
  Alert, ScrollView, Dimensions
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { createClient } from '@supabase/supabase-js';
import { VideoView, useVideoPlayer } from 'expo-video';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const SUPABASE_URL = 'https://bavhladheuguygjuaolh.supabase.co';
const SUPABASE_KEY = 'sb_publishable_bYZ-xpR4yijR0zVMl5-d2w_Un1PaTK5';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const VIDEO_BUCKET = 'Raytop vedios';

function FeedVideo({ item, active }) {
  const [muted, setMuted] = useState(true);

  const player = useVideoPlayer(item.video_url, player => {
    player.loop = true;
    player.muted = true;
  });

  useEffect(() => {
    if (active) {
      player.play();
    } else {
      player.pause();
    }
  }, [active, player]);

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  return (
    <View style={styles.videoPage}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="cover"
        nativeControls={false}
      />

      <View style={styles.videoOverlay}>

        <View style={styles.rightActions}>
          <TouchableOpacity style={styles.action}>
            <Text style={styles.actionIcon}>❤️</Text>
            <Text style={styles.actionText}>Like</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.action}
            onPress={() => Alert.alert(
              'RayTop',
              'Comments feature is coming next.'
            )}
          >
            <Text style={styles.actionIcon}>💬</Text>
            <Text style={styles.actionText}>Comment</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.action}
            onPress={() => Alert.alert(
              'RayTop',
              'Share feature is coming next.'
            )}
          >
            <Text style={styles.actionIcon}>↗️</Text>
            <Text style={styles.actionText}>Share</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.action}
            onPress={() => setMuted(!muted)}
          >
            <Text style={styles.actionIcon}>
              {muted ? '🔇' : '🔊'}
            </Text>
            <Text style={styles.actionText}>
              {muted ? 'Unmute' : 'Mute'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.captionArea}>
          <Text style={styles.username}>
            @RayTop Creator
          </Text>

          <Text style={styles.caption}>
            {item.caption || 'Welcome to RayTop'}
          </Text>

          <Text style={styles.music}>
            ♪ Original sound - RayTop
          </Text>
        </View>

      </View>
    </View>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [posts, setPosts] = useState([]);
  const [caption, setCaption] = useState('');
  const [activePostId, setActivePostId] = useState(null);

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems.length > 0) {
      setActivePostId(viewableItems[0].item.id);
    }
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 80
  }).current;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data: listener } =
      supabase.auth.onAuthStateChange(
        (_event, currentSession) => {
          setSession(currentSession);
        }
      );

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) loadPosts();
  }, [session]);

  async function signUp() {
    if (!email.trim() || !password) {
      Alert.alert('RayTop', 'Enter email and password.');
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password
    });

    setLoading(false);

    if (error) {
      Alert.alert('Sign up failed', error.message);
    } else {
      Alert.alert('RayTop', 'Account created. Check your email.');
    }
  }

  async function signIn() {
    if (!email.trim() || !password) {
      Alert.alert('RayTop', 'Enter email and password.');
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });

    setLoading(false);

    if (error) {
      Alert.alert('Login failed', error.message);
    }
  }

  async function loadPosts() {
    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      Alert.alert('Feed error', error.message);
      return;
    }

    const newPosts = data || [];
    setPosts(newPosts);

    if (newPosts.length > 0) {
      setActivePostId(newPosts[0].id);
    }
  }

  async function uploadVideo() {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow access to videos.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      quality: 1
    });

    if (result.canceled) return;

    const video = result.assets[0];

    setLoading(true);

    try {
      const response = await fetch(video.uri);
      const fileData = await response.arrayBuffer();

      const extension =
        video.fileName?.split('.').pop() || 'mp4';

      const filePath =
        `${session.user.id}/${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from(VIDEO_BUCKET)
        .upload(filePath, fileData, {
          contentType: video.mimeType || 'video/mp4',
          upsert: false
        });

      if (uploadError) throw uploadError;

      const { data: publicData } = supabase.storage
        .from(VIDEO_BUCKET)
        .getPublicUrl(filePath);

      const { error: postError } = await supabase
        .from('posts')
        .insert({
          user_id: session.user.id,
          caption: caption.trim(),
          video_url: publicData.publicUrl
        });

      if (postError) throw postError;

      setCaption('');

      Alert.alert('RayTop', 'Video uploaded successfully!');

      await loadPosts();

    } catch (error) {
      Alert.alert('Upload failed', error.message);
    }

    setLoading(false);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setPosts([]);
  }

  if (!session) {
    return (
      <ScrollView contentContainerStyle={styles.auth}>
        <Text style={styles.logo}>RayTop</Text>

        <Text style={styles.subtitle}>
          Connect. Create. Share.
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Email address"
          placeholderTextColor="#999"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor="#999"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        <TouchableOpacity
          style={styles.button}
          onPress={signIn}
          disabled={loading}
        >
          <Text style={styles.buttonText}>Log In</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={signUp}
          disabled={loading}
        >
          <Text style={styles.buttonText}>Create Account</Text>
        </TouchableOpacity>

        {loading && <ActivityIndicator color="#ff3158" />}
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>

      <View style={styles.header}>
        <Text style={styles.logoSmall}>RayTop</Text>

        <TouchableOpacity onPress={signOut}>
          <Text style={styles.logout}>Log out</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.uploadArea}>
        <TextInput
          style={styles.captionInput}
          placeholder="Write a caption..."
          placeholderTextColor="#aaa"
          value={caption}
          onChangeText={setCaption}
        />

        <TouchableOpacity
          style={styles.uploadButton}
          onPress={uploadVideo}
          disabled={loading}
        >
          <Text style={styles.buttonText}>＋ Post Video</Text>
        </TouchableOpacity>
      </View>

      {loading && <ActivityIndicator color="#ff3158" />}

      <FlatList
        data={posts}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <FeedVideo
            item={item}
            active={item.id === activePostId}
          />
        )}
        pagingEnabled
        snapToAlignment="start"
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        onRefresh={loadPosts}
        refreshing={false}
        ListEmptyComponent={
          <Text style={styles.empty}>
            No videos yet. Be the first to post!
          </Text>
        }
      />

      <View style={styles.bottomBar}>
        <Text style={styles.navActive}>⌂ Home</Text>
        <Text style={styles.nav}>⌕ Discover</Text>
        <Text style={styles.nav}>＋ Create</Text>
        <Text style={styles.nav}>♡ Activity</Text>
        <Text style={styles.nav}>♙ Profile</Text>
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090914'
  },
  auth: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 25,
    backgroundColor: '#090914'
  },
  logo: {
    color: '#ff3158',
    fontSize: 42,
    fontWeight: 'bold',
    textAlign: 'center'
  },
  subtitle: {
    color: 'white',
    textAlign: 'center',
    marginBottom: 35
  },
  input: {
    backgroundColor: '#19192a',
    color: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 15
  },
  button: {
    backgroundColor: '#ff3158',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginVertical: 8
  },
  secondaryButton: {
    backgroundColor: '#762cff',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginVertical: 8
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold'
  },
  header: {
    height: 58,
    paddingHorizontal: 16,
    backgroundColor: '#19192a',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  logoSmall: {
    color: '#ff3158',
    fontSize: 25,
    fontWeight: 'bold'
  },
  logout: {
    color: 'white',
    padding: 8
  },
  uploadArea: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    gap: 8,
    backgroundColor: '#090914'
  },
  captionInput: {
    flex: 1,
    backgroundColor: '#19192a',
    color: 'white',
    padding: 11,
    borderRadius: 10
  },
  uploadButton: {
    backgroundColor: '#ff3158',
    padding: 12,
    borderRadius: 10
  },
  videoPage: {
    height: SCREEN_HEIGHT - 155,
    backgroundColor: 'black'
  },
  video: {
    width: '100%',
    height: '100%',
    backgroundColor: 'black'
  },
  videoOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end'
  },
  rightActions: {
    position: 'absolute',
    right: 12,
    bottom: 85,
    alignItems: 'center',
    gap: 20
  },
  action: {
    alignItems: 'center'
  },
  actionIcon: {
    fontSize: 30
  },
  actionText: {
    color: 'white',
    fontSize: 11,
    marginTop: 3
  },
  captionArea: {
    padding: 15,
    paddingBottom: 25,
    width: '78%'
  },
  username: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 8
  },
  caption: {
    color: 'white',
    fontSize: 14,
    marginBottom: 8
  },
  music: {
    color: 'white',
    fontSize: 12
  },
  bottomBar: {
    height: 55,
    backgroundColor: '#090914',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center'
  },
  nav: {
    color: '#aaa',
    fontSize: 11
  },
  navActive: {
    color: '#ff3158',
    fontWeight: 'bold',
    fontSize: 11
  },
  empty: {
    color: '#aaa',
    textAlign: 'center',
    marginTop: 40
  }
});
