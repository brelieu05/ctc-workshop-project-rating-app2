import React from 'react';
import './Leaderboard.css';

function Leaderboard({ projects, onProjectSelect }) {
  const getRankEmoji = (index) => {
    if (index === 0) return '🥇';
    if (index === 1) return '🥈';
    if (index === 2) return '🥉';
    return `${index + 1}.`;
  };


  if (projects.length === 0) {
    return (
      <div className="leaderboard-container">
        <h2>Leaderboard</h2>
        <div className="empty-state">
          <p>No projects yet. Be the first to add one! 🚀</p>
        </div>
      </div>
    );
  }

  return (
    <div className="leaderboard-container">
      <h2>📊 Leaderboard</h2>
      <div className="projects-grid">
        {projects.map((project, index) => (
          <div
            key={project.id}
            className="project-card"
            onClick={() => onProjectSelect(project)}
          >
            <div className="project-rank">{getRankEmoji(index)}</div>
            <div className="project-info">
              <h3 className="project-name">{project.name}</h3>
              <div className="project-stats">
                <div className="favorite-badge">
                  ❤️ {project.favorite_count || 0}
                </div>
                <div className="favorite-label">
                  {project.favorite_count === 1 ? 'favorite' : 'favorites'}
                </div>
              </div>
            </div>
            <div className="card-arrow">→</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default Leaderboard;

