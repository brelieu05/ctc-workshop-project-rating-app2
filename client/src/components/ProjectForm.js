import React, { useState } from 'react';
import axios from 'axios';
import './ProjectForm.css';

const API_URL = process.env.REACT_APP_API_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5000');

function ProjectForm({ onProjectAdded }) {
  const [projectName, setProjectName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!projectName.trim()) {
      setError('Please enter a project name');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await axios.post(`${API_URL}/api/projects`, { name: projectName });
      setProjectName('');
      onProjectAdded();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add project');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="project-form-container">
      <form className="project-form" onSubmit={handleSubmit}>
        <h2>Add a New Project</h2>
        <div className="form-group">
          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder="Enter project name..."
            className="project-input"
            disabled={loading}
          />
          <button 
            type="submit" 
            className="submit-btn"
            disabled={loading}
          >
            {loading ? 'Adding...' : 'Add Project'}
          </button>
        </div>
        {error && <div className="error-message">{error}</div>}
      </form>
    </div>
  );
}

export default ProjectForm;

