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

    newSocket.on('favoriteUpdated', (data) => {
      setProjects(prevProjects =>
        prevProjects.map(project =>
          project.id === data.projectId
            ? { ...project, favorite_count: data.favoriteCount, is_favorited: data.isFavorited }
            : project
        )
      );
      // Update selected project if it's the one being favorited
      if (selectedProject && selectedProject.id === data.projectId) {
        setSelectedProject(prev => ({
          ...prev,
          favorite_count: data.favoriteCount,
          is_favorited: data.isFavorited
        }));
      }
      // If user switched favorites, we need to update the previously favorited project too
      // This is handled by the socket event for the old project
    });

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
          />
        )}
      </div>
    </div>
  );
}

export default App;

