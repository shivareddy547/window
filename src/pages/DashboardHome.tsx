import React from 'react';
import { Link } from 'react-router-dom';
import AuthService from '../services/AuthService';
import Navbar from '../components/Navbar';
const DashboardHome: React.FC = () => {
  const user = AuthService.getCurrentUser();
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white">
      <Navbar />
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl md:text-6xl font-bold text-primary mb-6">
            Welcome, {user?.name}!
          </h1>
          <p className="text-xl text-gray-700 mb-8">
            You're successfully logged in to Blue Themed App.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg mx-auto">
            <Link 
              to="/dashboard" 
              className="block bg-primary text-white px-8 py-6 rounded-xl font-semibold text-lg hover:bg-blue-700 transition-colors touch-manipulation active:scale-95"
            >
              Go to Dashboard
            </Link>
            <Link 
              to="/contact" 
              className="block border-2 border-primary text-primary px-8 py-6 rounded-xl font-semibold text-lg hover:bg-blue-50 transition-colors touch-manipulation active:scale-95"
            >
              Contact Support
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
export default DashboardHome;
