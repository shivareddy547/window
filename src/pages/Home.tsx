import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthService from '../services/AuthService';
import Navbar from '../components/Navbar';
const Home: React.FC = () => {
  const navigate = useNavigate();
  useEffect(() => {
    if (AuthService.isAuthenticated()) {
      navigate('/home');
    }
  }, [navigate]);
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white">
      <Navbar />
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl md:text-6xl font-bold text-primary mb-6">
            Welcome to Blue Themed App
          </h1>
          <p className="text-xl text-gray-700 mb-8">
            This is the Home page built with React + TypeScript + Tailwind CSS.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <a 
              href="/login" 
              className="inline-block bg-primary text-white px-8 py-4 rounded-lg font-semibold text-lg hover:bg-blue-700 transition-colors touch-manipulation active:scale-95"
            >
              Get Started
            </a>
            <a 
              href="/contact" 
              className="inline-block border-2 border-primary text-primary px-8 py-4 rounded-lg font-semibold text-lg hover:bg-blue-50 transition-colors touch-manipulation active:scale-95"
            >
              Contact Us
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
export default Home;
