import React, { useState } from 'react';
import { useHubStore } from '../store';
import { Card, Badge, Button, Modal, Tabs, Table } from '../components/ui';

export function SocialPage() {
  const { socialPosts, mediaJobs, tasks, approvePost, publishPost, createSocialPost } = useHubStore();
  const [activeTab, setActiveTab] = useState('posts');
  const [showCreate, setShowCreate] = useState(false);
  const [selectedJob, setSelectedJob] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState<'facebook' | 'instagram'>('instagram');
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('');

  const handleCreate = () => {
    const job = mediaJobs.find(j => j.id === selectedJob);
    if (!job) return;
    createSocialPost({
      mediaJobId: selectedJob,
      taskId: job.taskId,
      platform: selectedPlatform,
      caption,
      hashtags: hashtags.split(',').map(h => h.trim()).filter(Boolean),
      status: 'pending_approval',
    });
    setShowCreate(false);
    setCaption(''); setHashtags(''); setSelectedJob('');
  };

  const generateCaption = () => {
    // Simulate AI-generated caption
    const captions = [
      '🚀 The future is quantum. Watch how our latest device redefines what\'s possible. #QuantumComputing #Innovation',
      '✨ Introducing our breakthrough in quantum processing. See it in action! #Tech #FutureIsNow',
      '🔮 Quantum Horizons brings you the next generation of computing power. #QuantumHorizons #Technology',
    ];
    setCaption(captions[Math.floor(Math.random() * captions.length)]);
    setHashtags('QuantumComputing, Innovation, Tech, FutureTech, QuantumHorizons');
  };

  const completedJobs = mediaJobs.filter(j => j.status === 'completed');
  const pendingPosts = socialPosts.filter(p => p.status === 'pending_approval' || p.status === 'approved');
  const publishedPosts = socialPosts.filter(p => p.status === 'published');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Social Publishing</h1>
          <p className="text-sm text-gray-500 mt-1">Publish AI-generated reels to Facebook & Instagram with approval workflow</p>
        </div>
        <Button onClick={() => setShowCreate(true)}>+ Create Post</Button>
      </div>

      {/* Meta Connection Status */}
      <Card className="p-4 bg-gradient-to-r from-blue-600 to-violet-600 border-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center text-xl">🔷</div>
            <div>
              <p className="text-white font-semibold text-sm">Meta Business Suite — Connected</p>
              <p className="text-white/70 text-xs">Facebook Page: Quantum Horizons • Instagram: @quantumhorizons</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Badge variant="success">OAuth Active</Badge>
            <Badge variant="info">Graph API v21</Badge>
          </div>
        </div>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold text-gray-900">{socialPosts.length}</p>
          <p className="text-xs text-gray-500">Total Posts</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold text-emerald-600">{publishedPosts.length}</p>
          <p className="text-xs text-gray-500">Published</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold text-amber-600">{pendingPosts.length}</p>
          <p className="text-xs text-gray-500">Pending Approval</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold text-blue-600">{completedJobs.length}</p>
          <p className="text-xs text-gray-500">Ready to Publish</p>
        </Card>
      </div>

      <Tabs
        tabs={[
          { id: 'posts', label: '📱 All Posts' },
          { id: 'pending', label: '⏳ Pending Approval' },
          { id: 'published', label: '✅ Published' },
        ]}
        active={activeTab}
        onChange={setActiveTab}
      />

      {/* Posts Grid */}
      {(activeTab === 'posts' || activeTab === 'pending') && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(activeTab === 'pending' ? pendingPosts : socialPosts).map(post => {
            const job = mediaJobs.find(j => j.id === post.mediaJobId);
            const task = tasks.find(t => t.id === post.taskId);
            
            return (
              <Card key={post.id} className="overflow-hidden">
                {/* Video Preview Placeholder */}
                <div className="aspect-[9/16] max-h-48 bg-gradient-to-br from-gray-800 to-gray-900 flex items-center justify-center relative">
                  <div className="text-center">
                    <div className="text-4xl mb-2">🎬</div>
                    <p className="text-xs text-gray-400">Video Preview</p>
                    {job && <p className="text-xs text-gray-500 mt-1">{job.duration}s • {job.resolution} • {job.aspectRatio}</p>}
                  </div>
                  <div className="absolute top-2 right-2">
                    <Badge variant={post.platform === 'instagram' ? 'purple' : 'info'}>
                      {post.platform === 'instagram' ? '📸 IG Reel' : '📘 FB Reel'}
                    </Badge>
                  </div>
                </div>
                
                <div className="p-4">
                  <p className="text-sm text-gray-900 line-clamp-2 mb-2">{post.caption}</p>
                  <div className="flex flex-wrap gap-1 mb-3">
                    {post.hashtags.slice(0, 3).map(h => (
                      <span key={h} className="text-xs text-blue-600">#{h}</span>
                    ))}
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <Badge variant={
                      post.status === 'published' ? 'success' :
                      post.status === 'approved' ? 'info' :
                      post.status === 'pending_approval' ? 'warning' :
                      post.status === 'scheduled' ? 'purple' : 'danger'
                    }>
                      {post.status.replace('_', ' ')}
                    </Badge>
                    
                    <div className="flex gap-1">
                      {post.status === 'pending_approval' && (
                        <Button size="sm" variant="success" onClick={() => approvePost(post.id)}>Approve</Button>
                      )}
                      {post.status === 'approved' && (
                        <Button size="sm" onClick={() => publishPost(post.id)}>Publish Now</Button>
                      )}
                      {post.status === 'published' && post.publishedUrl && (
                        <a href={post.publishedUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline">View →</a>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {activeTab === 'published' && (
        <Card>
          <Table headers={['Post', 'Platform', 'Caption', 'Published URL', 'Published At', 'Approved By']}>
            {publishedPosts.map(post => (
              <tr key={post.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 text-sm font-medium text-gray-900">{post.id}</td>
                <td className="px-4 py-3">
                  <Badge variant={post.platform === 'instagram' ? 'purple' : 'info'}>
                    {post.platform === 'instagram' ? '📸 Instagram' : '📘 Facebook'}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-xs text-gray-600 max-w-xs truncate">{post.caption}</td>
                <td className="px-4 py-3">
                  <a href={post.publishedUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline">
                    {post.publishedUrl?.substring(0, 30)}...
                  </a>
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">{post.publishedAt ? new Date(post.publishedAt).toLocaleString() : '-'}</td>
                <td className="px-4 py-3 text-xs text-gray-600">{post.approvedBy ? 'Fatima Khan' : '-'}</td>
              </tr>
            ))}
          </Table>
        </Card>
      )}

      {/* Publishing Workflow */}
      <Card className="p-5">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">📋 Publishing Workflow</h3>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="bg-purple-50 border border-purple-100 rounded-lg px-3 py-2 text-xs text-purple-700">
            1. Video Generated<br /><span className="text-purple-500">(Seedance 2.5)</span>
          </div>
          <span className="text-gray-400">→</span>
          <div className="bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 text-xs text-blue-700">
            2. Caption Generated<br /><span className="text-blue-500">(Claude/GPT/Qwen)</span>
          </div>
          <span className="text-gray-400">→</span>
          <div className="bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 text-xs text-amber-700">
            3. Manager Approval<br /><span className="text-amber-500">(Team Manager)</span>
          </div>
          <span className="text-gray-400">→</span>
          <div className="bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2 text-xs text-emerald-700">
            4. Published<br /><span className="text-emerald-500">(Meta Graph API)</span>
          </div>
          <span className="text-gray-400">→</span>
          <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-700">
            5. Audit Logged<br /><span className="text-gray-500">(Post URL + Task ID)</span>
          </div>
        </div>
      </Card>

      {/* Create Post Modal */}
      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="Create Social Post" size="lg">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Source Video</label>
            <select
              value={selectedJob}
              onChange={(e) => setSelectedJob(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              <option value="">Select a completed video...</option>
              {completedJobs.map(j => (
                <option key={j.id} value={j.id}>
                  {j.prompt.substring(0, 50)}... ({j.duration}s, {j.resolution})
                </option>
              ))}
            </select>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Platform</label>
              <div className="flex gap-2">
                <button
                  onClick={() => setSelectedPlatform('instagram')}
                  className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium border transition-all ${selectedPlatform === 'instagram' ? 'bg-violet-50 border-violet-300 text-violet-700' : 'border-gray-200 text-gray-600'}`}
                >
                  📸 Instagram Reel
                </button>
                <button
                  onClick={() => setSelectedPlatform('facebook')}
                  className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium border transition-all ${selectedPlatform === 'facebook' ? 'bg-blue-50 border-blue-300 text-blue-700' : 'border-gray-200 text-gray-600'}`}
                >
                  📘 Facebook Reel
                </button>
              </div>
            </div>
            <div className="flex items-end">
              <Button variant="secondary" size="md" onClick={generateCaption}>✨ AI Generate Caption</Button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Caption</label>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              placeholder="Write your caption or use AI to generate one..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Hashtags (comma-separated)</label>
            <input
              value={hashtags}
              onChange={(e) => setHashtags(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              placeholder="QuantumComputing, Innovation, Tech"
            />
          </div>

          <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
            <p className="text-xs text-blue-700">
              💡 Caption generation uses a low-credit sub-task (Claude Haiku / GPT-4o-mini) — approximately 0.5 credits per generation.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!selectedJob || !caption}>Submit for Approval</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
