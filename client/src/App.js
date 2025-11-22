import React, { useState, useEffect } from 'react';
import axios from 'axios';
import io from 'socket.io-client';
import { getUserId } from './utils/userId';
import './App.css';
import ProjectForm from './components/ProjectForm';
import Leaderboard from './components/Leaderboard';
import ProjectDetails from './components/ProjectDetails';
import PresenterView from './components/PresenterView';

const API_URL = process.env.REACT_APP_API_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5000');

function App() {
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);
  const [presenterProjectId, setPresenterProjectId] = useState(null);
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    // Initialize socket connection
    const socketUrl = process.env.REACT_APP_API_URL || (process.env.NODE_ENV === 'production' ? window.location.origin : 'http://localhost:5000');
    const newSocket = io(socketUrl);
    setSocket(newSocket);

    // Listen for real-time updates
    newSocket.on('projectAdded', (project) => {
      fetchProjects();
    });

    newSocket.on('projectDeleted', (data) => {
      setProjects(prevProjects => 
        prevProjects.filter(project => project.id !== data.projectId)
      );
      // If the deleted project is currently selected, go back to leaderboard
      if (selectedProject && selectedProject.id === data.projectId) {
        setSelectedProject(null);
      }
    });

    // Favorites are private per user, no need to listen for updates from other users

    newSocket.on('newComment', (comment) => {
      if (selectedProject && selectedProject.id === comment.project_id) {
        setSelectedProject(prev => ({
          ...prev,
          comments: [comment, ...(prev.comments || [])]
        }));
      }
    });

    return () => newSocket.close();
  }, [selectedProject]);

  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      const userId = getUserId();
      const response = await axios.get(`${API_URL}/api/projects`, {
        params: { userId }
      });
      setProjects(response.data);
    } catch (error) {
      console.error('Error fetching projects:', error);
    }
  };

  const handleProjectSelect = async (project) => {
    try {
      const commentsResponse = await axios.get(`${API_URL}/api/comments/${project.id}`);
      setSelectedProject({
        ...project,
        comments: commentsResponse.data
      });
    } catch (error) {
      console.error('Error fetching comments:', error);
      setSelectedProject({ ...project, comments: [] });
    }
  };

  const handleBackToList = () => {
    setSelectedProject(null);
  };

  const handlePresenterView = (projectId) => {
    setPresenterProjectId(projectId);
  };

  const handleClosePresenterView = () => {
    setPresenterProjectId(null);
  };

  const handleProjectDeleted = () => {
    fetchProjects();
    setSelectedProject(null);
  };

  // If presenter view is active, show it
  if (presenterProjectId) {
    return (
      <PresenterView
        projectId={presenterProjectId}
        socket={socket}
        onClose={handleClosePresenterView}
      />
    );
  }

  return (
    <div className="App">
      <div className="container">
        <header className="app-header">
          <h1>🌟 Project Rating App</h1>
          <p>Favorite projects, share your thoughts, and see the leaderboard!</p>
        </header>

        {!selectedProject ? (
          <>
            <ProjectForm onProjectAdded={fetchProjects} />
            <Leaderboard 
              projects={projects} 
              onProjectSelect={handleProjectSelect}
            />
          </>
        ) : (
          <ProjectDetails
            project={selectedProject}
            socket={socket}
            onBack={handleBackToList}
            onFavoriteUpdated={fetchProjects}
            onPresenterView={handlePresenterView}
            onProjectDeleted={handleProjectDeleted}
          />
        )}
      </div>
    </div>
  );
}

export default App;

