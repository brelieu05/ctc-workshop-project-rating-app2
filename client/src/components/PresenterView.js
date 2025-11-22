import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { getUserId } from '../utils/userId';
import './PresenterView.css';

const API_URL = process.env.REACT_APP_API_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5000');

function PresenterView({ projectId, socket, onClose }) {
  const [project, setProject] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newUpdate, setNewUpdate] = useState(false);

  const fetchProjectData = useCallback(async () => {
    setLoading(true);
    try {
      // Fetch project with latest favorite count
      const userId = getUserId();
      const projectsResponse = await axios.get(`${API_URL}/api/projects`, {
        params: { userId }
      });
      const projectData = projectsResponse.data.find(p => p.id === projectId);
      
      if (projectData) {
        // Fetch comments
        const commentsResponse = await axios.get(`${API_URL}/api/comments/${projectId}`);
        setProject(projectData);
        setComments(commentsResponse.data);
      }
    } catch (error) {
      console.error('Error fetching project data:', error);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchProjectData();
  }, [fetchProjectData]);

  useEffect(() => {
    if (socket && project) {
      // Listen for new comments
      socket.on('newComment', (newComment) => {
        if (newComment.project_id === project.id) {
          setComments(prev => [newComment, ...prev]);
          setNewUpdate(true);
          setTimeout(() => setNewUpdate(false), 2000);
        }
      });

      // Listen for favorite updates
      socket.on('favoriteUpdated', (data) => {
        if (data.projectId === project.id) {
          setProject(prev => ({
            ...prev,
            favorite_count: data.favoriteCount
          }));
          setNewUpdate(true);
          setTimeout(() => setNewUpdate(false), 2000);
        }
      });
    }

    return () => {
      if (socket) {
        socket.off('newComment');
        socket.off('favoriteUpdated');
      }
    };
  }, [socket, project]);

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString();
  };


  if (loading) {
    return (
      <div className="presenter-view">
        <div className="presenter-loading">Loading...</div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="presenter-view">
        <div className="presenter-error">Project not found</div>
      </div>
    );
  }

  return (
    <div className="presenter-view">
      <button className="presenter-close-btn" onClick={onClose}>
        ✕ Exit Presenter View
      </button>
      
      <div className="presenter-content">
        <div className="presenter-header">
          <h1 className="presenter-project-name">{project.name}</h1>
          <div className="presenter-favorite-section">
            <div 
              className={`presenter-favorite-value ${newUpdate ? 'favorite-updated' : ''}`}
            >
              ❤️ {project.favorite_count || 0}
            </div>
            <div className="presenter-favorite-label">
              {project.favorite_count === 1 ? 'favorite' : 'favorites'}
            </div>
            {newUpdate && <div className="live-indicator">🔴 LIVE</div>}
          </div>
        </div>

        <div className="presenter-main">
          <div className="presenter-comments-section">
            <h2 className="presenter-comments-title">💬 Live Comments</h2>
            <div className="presenter-comments-list">
              {comments.length === 0 ? (
                <div className="presenter-no-comments">
                  No comments yet. Waiting for feedback...
                </div>
              ) : (
                comments.map((comment) => (
                  <div key={comment.id} className="presenter-comment-item">
                    <div className="presenter-comment-header">
                      <span className="presenter-comment-author">{comment.username}</span>
                      <span className="presenter-comment-date">{formatDate(comment.created_at)}</span>
                    </div>
                    <div className="presenter-comment-text">{comment.comment}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PresenterView;

