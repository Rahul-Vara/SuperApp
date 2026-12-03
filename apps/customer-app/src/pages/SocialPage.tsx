import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, Send, Sparkles } from 'lucide-react';
import { Avatar, Badge, Button, Card, Input, NoticeBanner, Skeleton } from '@superapp/ui';
import {
  useCreateSocialPostMutation,
  useLikeSocialPostMutation,
  useSocialPostsQuery,
} from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

export function SocialPage() {
  const { currentUser, likedPostIds, toggleLikedPost } = useCustomerStore();
  const { data: postsResponse, isLoading } = useSocialPostsQuery();
  const createPost = useCreateSocialPostMutation();
  const likePost = useLikeSocialPostMutation();

  const [formatFilter, setFormatFilter] = useState('All');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [format, setFormat] = useState('Community Note');
  const [notice, setNotice] = useState<string | null>(null);

  const posts = postsResponse?.data ?? [];
  const filteredPosts =
    formatFilter === 'All' ? posts : posts.filter((p) => p.format === formatFilter);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !caption.trim()) return;
    setNotice(null);

    if (!currentUser) {
      setNotice('Sign in on /login with httpOnly cookies to publish persistent posts to PostgreSQL.');
      return;
    }

    try {
      await createPost.mutateAsync({
        title: title.trim(),
        caption: caption.trim(),
        format,
        tags: ['Community'],
      });
      setTitle('');
      setCaption('');
      setNotice('Post published to the community feed.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to publish post right now.');
    }
  };

  const handleLike = async (postId: string) => {
    toggleLikedPost(postId);
    if (currentUser && !postId.startsWith('post-preview-')) {
      try {
        await likePost.mutateAsync(postId);
      } catch {
        // Optimistic UI remains intact
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            SuperApp Community &amp; Social Feed
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Local neighborhood tips, event drops, seasonal guides, and verified partner announcements.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['All', 'Community Note', 'Guide', 'Event Highlight'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFormatFilter(tab)}
              className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                formatFilter === tab
                  ? 'border-orange-500 bg-orange-50 text-orange-700 dark:border-orange-500/50 dark:bg-orange-500/15 dark:text-orange-300'
                  : 'border-[#EAE2D6] hover:border-orange-300 dark:border-[#2B252E]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {notice && <NoticeBanner title="Community Feed" description={notice} />}

      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-base font-bold">
            <Sparkles className="h-4 w-4 text-orange-600 dark:text-orange-400" />
            Share a Neighborhood Highlight
          </div>
          {!currentUser && (
            <Link to="/login" className="text-xs font-bold text-orange-600 hover:underline">
              Sign in to publish →
            </Link>
          )}
        </div>
        <form onSubmit={handlePublish} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Headline (e.g. Organic mango box group buy)"
              className="sm:col-span-2"
            />
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              aria-label="Post format"
              className="h-10 rounded-xl border border-stone-200 bg-[#FFFDF9] px-3 text-xs font-semibold dark:border-[#2F2836] dark:bg-[#171419]"
            >
              <option value="Community Note">Community Note</option>
              <option value="Guide">Guide</option>
              <option value="Event Highlight">Event Highlight</option>
            </select>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write recommendations, timings, or tips for your neighborhood..."
            />
            <Button type="submit" disabled={createPost.isPending}>
              <Send className="h-4 w-4" /> Post
            </Button>
          </div>
        </form>
      </Card>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredPosts.map((post) => {
            const isLiked = likedPostIds.includes(post.id);
            return (
              <Card key={post.id} className="flex flex-col justify-between p-5 space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={post.author.name} size="sm" />
                      <div>
                        <div className="text-xs font-bold">{post.author.name}</div>
                        <div className="text-[11px] text-stone-400">
                          {new Date(post.createdAt).toLocaleDateString('en-IN')}
                        </div>
                      </div>
                    </div>
                    <Badge variant="secondary">{post.format}</Badge>
                  </div>
                  <h2 className="font-display text-lg font-bold">{post.title}</h2>
                  <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                    {post.caption}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {post.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-semibold text-stone-600 dark:bg-[#241E29] dark:text-stone-300"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-4 border-t border-[#EAE2D6] pt-3 text-xs dark:border-[#2B252E]">
                  <button
                    type="button"
                    onClick={() => void handleLike(post.id)}
                    className={`inline-flex items-center gap-1.5 font-bold transition ${
                      isLiked ? 'text-rose-600' : 'text-stone-500 hover:text-rose-600'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} />
                    {post.likesCount + (isLiked && post.id.startsWith('post-preview-') ? 1 : 0)}
                  </button>
                  <span className="inline-flex items-center gap-1.5 text-stone-500">
                    <MessageCircle className="h-4 w-4" />
                    {post.commentsCount}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

