
import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  FlatList, StyleSheet, ActivityIndicator,
  Alert, Modal, Share, Dimensions, StatusBar
} from 'react-native';

import { createClient } from '@supabase/supabase-js';
import { VideoView, useVideoPlayer } from 'expo-video';
import * as ImagePicker from 'expo-image-picker';

// SUPABASE CONNECTION
const SUPABASE_URL = 'https://bavhladheuguygjuaolh.supabase.co';
const SUPABASE_KEY = 'sb_publishable_bYZ-xpR4yijR0zVMl5-d2w_Un1PaTK5';
const VIDEO_BUCKET = 'Raytop vedios';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const { height, width } = Dimensions.get('window');

// VIDEO CARD
function VideoCard({
  post, active, liked, following,
  onLike, onComment, onShare, onProfile, onFollow
}) {
  const player = useVideoPlayer(post.video_url, p => {
    p.loop = true;
    p.muted = false;
  });

  useEffect(() => {
    if (active) {
      player.play();
    } else {
      player.pause();
    }
  }, [active, player]);

  return (
    <View style={styles.videoPage}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="cover"
        nativeControls={false}
      />

      <View style={styles.videoInfo}>
        <TouchableOpacity onPress={onProfile}>
          <Text style={styles.username}>
            @{post.username || 'creator'}
          </Text>
        </TouchableOpacity>
        <Text style={styles.caption}>
          {post.caption || 'Create and share on RayTop'}
        </Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity onPress={onProfile} style={styles.action}>
          <Text style={styles.actionIcon}>👤</Text>
          <Text style={styles.actionText}>Profile</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={onLike} style={styles.action}>
          <Text style={styles.actionIcon}>
            {liked ? '❤️' : '🤍'}
          </Text>
          <Text style={styles.actionText}>{post.likes_count || 0}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={onComment} style={styles.action}>
          <Text style={styles.actionIcon}>💬</Text>
          <Text style={styles.actionText}>{post.comments_count || 0}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={onShare} style={styles.action}>
          <Text style={styles.actionIcon}>↗️</Text>
          <Text style={styles.actionText}>Share</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={onFollow} style={styles.action}>
          <Text style={styles.actionIcon}>
            {following ? '✔️' : '➕'}
          </Text>
          <Text style={styles.actionText}>
            {following ? 'Following' : 'Follow'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// MAIN APP
export default function App() {
  const [posts, setPosts] = useState([]);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);

  const [likedPosts, setLikedPosts] = useState([]);
  const [following, setFollowing] = useState([]);

  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [selectedPost, setSelectedPost] = useState(null);

  const [commentVisible, setCommentVisible] = useState(false);
  const [profileVisible, setProfileVisible] = useState(false);
  const [notificationVisible, setNotificationVisible] = useState(false);
  const [uploadVisible, setUploadVisible] = useState(false);

  const [profile, setProfile] = useState(null);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);

  const listRef = useRef(null);

  useEffect(() => {
    startApp();

    const { data: listener } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setUser(session?.user || null);
        if (session?.user) {
          await loadLikes(session.user.id);
          await loadFollowing(session.user.id);
        } else {
          setLikedPosts([]);
          setFollowing([]);
        }
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  async function startApp() {
    try {
      const { data, error } = await supabase.auth.getUser();

      if (error) throw error;

      if (data.user) {
        setUser(data.user);
        await loadLikes(data.user.id);
        await loadFollowing(data.user.id);
      }

      await loadPosts();
    } catch (error) {
      Alert.alert('RayTop', error.message);
    } finally {
      setLoading(false);
    }
  }

  // LOAD FEED
  async function loadPosts() {
    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      Alert.alert('Feed error', error.message);
      return;
    }

    const results = await Promise.all(
      (data || []).map(async post => {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('username')
          .eq('id', post.user_id)
          .maybeSingle();

        const { count: likes } = await supabase
          .from('likes')
          .select('*', { count: 'exact', head: true })
          .eq('post_id', post.id);

        const { count: comments } = await supabase
          .from('comments')
          .select('*', { count: 'exact', head: true })
          .eq('post_id', post.id);

        return {
          ...post,
          username: profileData?.username || 'creator',
          likes_count: likes || 0,
          comments_count: comments || 0
        };
      })
    );

    setPosts(results);
  }

  async function loadLikes(userId) {
    const { data, error } = await supabase
      .from('likes')
      .select('post_id')
      .eq('user_id', userId);

    if (!error) setLikedPosts((data || []).map(x => x.post_id));
  }

  async function loadFollowing(userId) {
    const { data, error } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', userId);

    if (!error) setFollowing((data || []).map(x => x.following_id));
  }

  // LIKE
  async function toggleLike(post) {
    if (!user) return Alert.alert('Login required');

    const liked = likedPosts.includes(post.id);

    if (liked) {
      const { error } = await supabase
        .from('likes')
        .delete()
        .eq('post_id', post.id)
        .eq('user_id', user.id);

      if (error) return Alert.alert('Like error', error.message);

      setLikedPosts(old => old.filter(id => id !== post.id));
    } else {
      const { error } = await supabase
        .from('likes')
        .insert({
          post_id: post.id,
          user_id: user.id
        });

      if (error) return Alert.alert('Like error', error.message);

      setLikedPosts(old => [...old, post.id]);
    }

    loadPosts();
  }

  // COMMENTS
  async function openComments(post) {
    setSelectedPost(post);
    setCommentVisible(true);
    setComments([]);

    const { data, error } = await supabase
      .from('comments')
      .select('*')
      .eq('post_id', post.id)
      .order('created_at', { ascending: true });

    if (error) return Alert.alert('Comments', error.message);

    setComments(data || []);
  }

  async function sendComment() {
    if (!user) return Alert.alert('Login required');
    if (!commentText.trim() || !selectedPost) return;

    const { error } = await supabase
      .from('comments')
      .insert({
        post_id: selectedPost.id,
        user_id: user.id,
        content: commentText.trim()
      });

    if (error) return Alert.alert('Comment error', error.message);

    setCommentText('');
    await openComments(selectedPost);
    loadPosts();
  }

  // SHARE
  async function shareVideo(post) {
    try {
      await Share.share({
        message: `Watch this video on RayTop: ${post.video_url}`
      });
    } catch (error) {
      Alert.alert('Share error', error.message);
    }
  }

  // FOLLOW
  async function toggleFollow(post) {
    if (!user) return Alert.alert('Login required');
    if (post.user_id === user.id) return;

    const isFollowing = following.includes(post.user_id);

    if (isFollowing) {
      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('follower_id', user.id)
        .eq('following_id', post.user_id);

      if (error) return Alert.alert('Follow error', error.message);

      setFollowing(old => old.filter(id => id !== post.user_id));
    } else {
      const { error } = await supabase
        .from('follows')
        .insert({
          follower_id: user.id,
          following_id: post.user_id
        });

      if (error) return Alert.alert('Follow error', error.message);

      setFollowing(old => [...old, post.user_id]);
    }
  }

  // PROFILE
  async function openProfile(post) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', post.user_id)
      .maybeSingle();

    if (error) return Alert.alert('Profile error', error.message);

    setProfile(data);
    setProfileVisible(true);
  }

  // SELECT VIDEO
  async function uploadVideo() {
    if (!user) return Alert.alert('Login required');

    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      return Alert.alert('Gallery permission required');
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      quality: 1
    });

    if (result.canceled || !result.assets?.length) return;

    setSelectedVideo(result.assets[0]);
    setCaption('');
    setUploadVisible(true);
  }

  // UPLOAD VIDEO TO SUPABASE
  async function publishVideo() {
    if (!user || !selectedVideo || uploading) return;

    setUploading(true);

    try {
      const asset = selectedVideo;

      const response = await fetch(asset.uri);
      const blob = await response.blob();

      const extension =
        asset.fileName?.split('.').pop()?.toLowerCase() || 'mp4';

      const filePath =
        `${user.id}/${Date.now()}.${extension}`;

      const { data: uploaded, error: uploadError } =
        await supabase.storage
          .from(VIDEO_BUCKET)
          .upload(filePath, blob, {
            contentType: asset.mimeType || 'video/mp4',
            upsert: false
          });

      if (uploadError) throw uploadError;

      const { data: publicData } = supabase.storage
        .from(VIDEO_BUCKET)
        .getPublicUrl(uploaded.path);

      const videoUrl = publicData.publicUrl;

      const { error: postError } = await supabase
        .from('posts')
        .insert({
          user_id: user.id,
          video_url: videoUrl,
          caption: caption.trim()
        });

      if (postError) throw postError;

      setUploadVisible(false);
      setSelectedVideo(null);
      setCaption('');

      await loadPosts();

      Alert.alert('RayTop', 'Video published successfully!');

      listRef.current?.scrollToOffset({
        offset: 0,
        animated: true
      });

      setActiveIndex(0);

    } catch (error) {
      Alert.alert('Upload failed', error.message);
    } finally {
      setUploading(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#ff3158" />
        <Text style={styles.white}>Loading RayTop...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar hidden />

      <View style={styles.header}>
        <Text style={styles.logo}>RayTop</Text>
        <TouchableOpacity onPress={() => setNotificationVisible(true)}>
          <Text style={styles.headerIcon}>🔔</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabs}>
        <Text style={styles.tabActive}>For You</Text>
        <Text style={styles.tab}>Following</Text>
        <Text style={styles.tab}>Discover</Text>
      </View>

      <FlatList
        ref={listRef}
        data={posts}
        keyExtractor={item => String(item.id)}
        pagingEnabled
        snapToInterval={height}
        decelerationRate="fast"
        getItemLayout={(_, index) => ({
          length: height,
          offset: height * index,
          index
        })}
        initialNumToRender={2}
        windowSize={3}
        showsVerticalScrollIndicator={false}
        onMomentumScrollEnd={event => {
          const index = Math.round(
            event.nativeEvent.contentOffset.y / height
          );
          setActiveIndex(index);
        }}
        renderItem={({ item, index }) => (
          <VideoCard
            post={item}
            active={index === activeIndex}
            liked={likedPosts.includes(item.id)}
            following={following.includes(item.user_id)}
            onLike={() => toggleLike(item)}
            onComment={() => openComments(item)}
            onShare={() => shareVideo(item)}
            onProfile={() => openProfile(item)}
            onFollow={() => toggleFollow(item)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.center}>
            <Text style={styles.white}>No videos yet.</Text>
            <Text style={styles.white}>Be the first creator!</Text>
          </View>
        }
      />

      <View style={styles.bottom}>
        <Text style={styles.bottomText}>⌂ Home</Text>

        <TouchableOpacity onPress={uploadVideo}>
          <Text style={styles.addButton}>＋</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setNotificationVisible(true)}>
          <Text style={styles.bottomText}>♧ Activity</Text>
        </TouchableOpacity>
      </View>

      {/* UPLOAD MODAL */}
      <Modal
        visible={uploadVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setUploadVisible(false)}
      >
        <View style={styles.modalBackground}>
          <View style={styles.profileBox}>
            <Text style={styles.modalTitle}>Create a RayTop post</Text>

            <Text style={styles.empty}>
              {selectedVideo?.fileName || 'Video selected'}
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Write a caption..."
              placeholderTextColor="#888"
              value={caption}
              onChangeText={setCaption}
              multiline
            />

            <TouchableOpacity
              style={styles.publishButton}
              disabled={uploading}
              onPress={publishVideo}
            >
              {uploading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.publishText}>Publish video</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setUploadVisible(false)}
            >
              <Text style={styles.close}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* COMMENTS */}
      <Modal
        visible={commentVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCommentVisible(false)}
      >
        <View style={styles.modalBackground}>
          <View style={styles.commentBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Comments</Text>
              <TouchableOpacity
                onPress={() => setCommentVisible(false)}
              >
                <Text style={styles.close}>✕</Text>
              </TouchableOpacity>
            </View>

            <FlatList
              data={comments}
              keyExtractor={item => String(item.id)}
              renderItem={({ item }) => (
                <View style={styles.comment}>
                  <Text style={styles.commentUser}>
                    {item.user_id === user?.id ? 'You' : 'Creator'}
                  </Text>
                  <Text style={styles.commentText}>{item.content}</Text>
                </View>
              )}
              ListEmptyComponent={
                <Text style={styles.empty}>No comments yet.</Text>
              }
            />

            <View style={styles.commentInput}>
              <TextInput
                style={styles.input}
                placeholder="Write a comment..."
                placeholderTextColor="#888"
                value={commentText}
                onChangeText={setCommentText}
              />
              <TouchableOpacity onPress={sendComment}>
                <Text style={styles.send}>Send</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* PROFILE */}
      <Modal
        visible={profileVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setProfileVisible(false)}
      >
        <View style={styles.modalBackground}>
          <View style={styles.profileBox}>
            <TouchableOpacity onPress={() => setProfileVisible(false)}>
              <Text style={styles.close}>✕</Text>
            </TouchableOpacity>

            <Text style={styles.profileIcon}>👤</Text>
            <Text style={styles.modalTitle}>
              @{profile?.username || 'Creator'}
            </Text>
            <Text style={styles.empty}>RayTop Creator</Text>
          </View>
        </View>
      </Modal>

      {/* NOTIFICATIONS */}
      <Modal
        visible={notificationVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setNotificationVisible(false)}
      >
        <View style={styles.modalBackground}>
          <View style={styles.profileBox}>
            <TouchableOpacity
              onPress={() => setNotificationVisible(false)}
            >
              <Text style={styles.close}>✕</Text>
            </TouchableOpacity>

            <Text style={styles.modalTitle}>Notifications</Text>
            <Text style={styles.empty}>
              Your activity notifications will appear here.
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// STYLES
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090914'
  },
  center: {
    height,
    width,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#090914'
  },
  white: {
    color: 'white',
    marginTop: 12
  },
  header: {
    position: 'absolute',
    top: 30,
    left: 15,
    right: 15,
    zIndex: 5,
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  logo: {
    color: '#ff3158',
    fontSize: 26,
    fontWeight: 'bold'
  },
  headerIcon: {
    color: 'white',
    fontSize: 25
  },
  tabs: {
    position: 'absolute',
    top: 85,
    zIndex: 5,
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 25
  },
  tabActive: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold'
  },
  tab: {
    color: '#aaa',
    fontSize: 15
  },
  videoPage: {
    height,
    width,
    backgroundColor: '#090914'
  },
  video: {
    width: '100%',
    height: '100%'
  },
  videoInfo: {
    position: 'absolute',
    bottom: 100,
    left: 15,
    width: '70%'
  },
  username: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold'
  },
  caption: {
    color: 'white',
    marginTop: 8
  },
  actions: {
    position: 'absolute',
    right: 12,
    bottom: 120,
    alignItems: 'center',
    gap: 20
  },
  action: {
    alignItems: 'center'
  },
  actionIcon: {
    fontSize: 29
  },
  actionText: {
    color: 'white',
    fontSize: 12,
    marginTop: 3
  },
  bottom: {
    position: 'absolute',
    bottom: 0,
    height: 60,
    backgroundColor: '#11111e',
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyCo
