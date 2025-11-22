import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { getUserId } from '../utils/userId';
import './ProjectDetails.css';

const API_URL = process.env.REACT_APP_API_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5000');

function ProjectDetails({ project, socket, onBack, onFavoriteUpdated, onPresenterView, onProjectDeleted }) {
  const [isFavorited, setIsFavorited] = useState(project.is_favorited || false);
  const [username, setUsername] = useState('');
  const [comment, setComment] = useState('');
  const [comments, setComments] = useState(project.comments || []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    setIsFavorited(project.is_favorited || false);
  }, [project]);

  useEffect(() => {
    if (socket) {
      socket.on('newComment', (newComment) => {
        if (newComment.project_id === project.id) {
          setComments(prev => [newComment, ...prev]);
        }
      });

      // Favorites are private, no need to listen for updates from other users
    }

    return () => {
      if (socket) {
        socket.off('newComment');
      }
    };
  }, [socket, project.id]);

  const handleFavoriteToggle = async () => {
    setLoading(true);
    setError('');

    try {
      const userId = getUserId();
      const response = await axios.post(`${API_URL}/api/favorites`, {
        projectId: project.id,
        userId: userId
      });
      
      setIsFavorited(response.data.isFavorited);
      // Refresh projects to update favorite status for all projects
      // (in case user switched favorites, the old favorite needs to be updated)
      onFavoriteUpdated();
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to toggle favorite');
    } finally {
      setLoading(false);
    }
  };

  const handleCommentSubmit = (e) => {
    e.preventDefault();
    
    if (!username.trim() || !comment.trim()) {
      setError('Please enter both username and comment');
      return;
    }

    if (socket) {
      socket.emit('addComment', {
        projectId: project.id,
        username: username.trim(),
        comment: comment.trim()
      });
      setComment('');
      setError('');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Are you sure you want to delete "${project.name}"? This action cannot be undone.`)) {
      return;
    }

    setDeleteLoading(true);
    setError('');

    try {
      await axios.delete(`${API_URL}/api/projects/${project.id}`);
      if (onProjectDeleted) {
        onProjectDeleted();
      }
      onBack(); // Navigate back to leaderboard
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete project');
      setDeleteLoading(false);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  return (
    <div className="project-details">
      <div className="project-details-header-buttons">
        <button className="back-btn" onClick={onBack}>
          ← Back to Leaderboard
        </button>
        <div className="header-buttons-right">
          <button className="presenter-btn" onClick={() => onPresenterView && onPresenterView(project.id)}>
            🎯 Presenter View
          </button>
          <button 
            className="delete-btn" 
            onClick={handleDelete}
            disabled={deleteLoading}
          >
            {deleteLoading ? 'Deleting...' : '🗑️ Delete Project'}
          </button>
        </div>
      </div>

      <div className="project-header">
        <h1>{project.name}</h1>
        {isFavorited && (
          <div className="project-favorite-display">
            <span className="favorite-indicator">❤️ Your favorite project</span>
          </div>
        )}
      </div>

      <div className="details-grid">
        <div className="favorite-section">
          <h2>Favorite this Project</h2>
          <button 
            onClick={handleFavoriteToggle}
            className={`favorite-btn ${isFavorited ? 'favorited' : ''}`}
            disabled={loading}
          >
            {loading ? (
              'Loading...'
            ) : isFavorited ? (
              '❤️ Favorited'
            ) : (
              '🤍 Add to Favorites'
            )}
          </button>
          <p className="favorite-help-text">
            {isFavorited 
              ? 'You have favorited this project! (You can only favorite one project at a time)' 
              : 'Click to favorite this project (this will replace your current favorite if you have one)'}
          </p>
        </div>

        <div className="comments-section">
          <h2>💬 Comments</h2>
          <form onSubmit={handleCommentSubmit} className="comment-form">
            <input
              type="text"
              placeholder="Your name..."
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="comment-username"
            />
            <div className="comment-input-group">
              <textarea
                placeholder="Write a comment..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="comment-textarea"
                rows="3"
              />
              <button type="submit" className="submit-comment-btn">
                Post
              </button>
            </div>
          </form>

          <div className="comments-list">
            {comments.length === 0 ? (
              <div className="no-comments">No comments yet. Be the first to comment! 💭</div>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className="comment-item">
                  <div className="comment-header">
                    <span className="comment-author">{comment.username}</span>
                    <span className="comment-date">{formatDate(comment.created_at)}</span>
                  </div>
                  <div className="comment-text">{comment.comment}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}
    </div>
  );
}

export default ProjectDetails;

