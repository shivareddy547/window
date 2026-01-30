import React, { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import AuthService from '../services/AuthService';
const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<{ name: string } | null>(null);
  useEffect(() => {
    const checkAuth = () => {
      const auth = AuthService.isAuthenticated();
      setIsAuthenticated(auth);
      if (auth) {
        setCurrentUser(AuthService.getCurrentUser());
      }
    };
    checkAuth();
    // Listen for storage changes (for logout in other tabs)
    const handleStorageChange = () => {
      checkAuth();
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);
  const handleLogout = () => {
    AuthService.logout();
    setIsAuthenticated(false);
    setCurrentUser(null);
    setMobileMenuOpen(false);
    navigate('/login');
  };
  const toggleMobileMenu = () => {
    setMobileMenuOpen(!mobileMenuOpen);
  };
  return (
    <nav className="bg-primary text-white shadow-md sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link 
            to={isAuthenticated ? "/home" : "/"} 
            className="text-2xl font-bold hover:opacity-90 transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          >
            BlueApp
          </Link>
          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-4">
            {isAuthenticated ? (
              <>
                <NavLink 
                  to="/home" 
                  className={({ isActive }) => 
                    `px-3 py-2 rounded-lg transition-colors ${isActive ? 'bg-blue-700' : 'hover:bg-blue-700/50'}`
                  }
                >
                  Home
                </NavLink>
                <NavLink 
                  to="/dashboard" 
                  className={({ isActive }) => 
                    `px-3 py-2 rounded-lg transition-colors ${isActive ? 'bg-blue-700' : 'hover:bg-blue-700/50'}`
                  }
                >
                  Dashboard
                </NavLink>
                <NavLink 
                  to="/contact" 
                  className={({ isActive }) => 
                    `px-3 py-2 rounded-lg transition-colors ${isActive ? 'bg-blue-700' : 'hover:bg-blue-700/50'}`
                  }
                >
                  Contact Us
                </NavLink>
                <div className="border-l border-blue-400 pl-4 ml-2">
                  <span className="text-blue-200 mr-2">Hello, {currentUser?.name}</span>
                  <button
                    onClick={handleLogout}
                    className="px-4 py-2 bg-red-500 hover:bg-red-600 rounded-lg font-semibold transition-colors touch-manipulation"
                  >
                    Logout
                  </button>
                </div>
              </>
            ) : (
              <>
                <NavLink 
                  to="/" 
                  className={({ isActive }) => 
                    `px-3 py-2 rounded-lg transition-colors ${isActive ? 'bg-blue-700' : 'hover:bg-blue-700/50'}`
                  }
                >
                  Home
                </NavLink>
                <NavLink 
                  to="/contact" 
                  className={({ isActive }) => 
                    `px-3 py-2 rounded-lg transition-colors ${isActive ? 'bg-blue-700' : 'hover:bg-blue-700/50'}`
                  }
                >
                  Contact Us
                </NavLink>
                <Link 
                  to="/login" 
                  className="px-4 py-2 bg-blue-800 hover:bg-blue-900 rounded-lg font-semibold transition-colors touch-manipulation"
                >
                  Login
                </Link>
                <Link 
                  to="/signup" 
                  className="px-4 py-2 bg-white text-primary hover:bg-blue-50 rounded-lg font-semibold transition-colors touch-manipulation"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
          {/* Mobile Menu Button */}
          <button
            onClick={toggleMobileMenu}
            className="md:hidden p-2 rounded-lg hover:bg-blue-700/50 transition-colors touch-manipulation"
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            <svg 
              className="w-6 h-6" 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              {mobileMenuOpen ? (
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={2} 
                  d="M6 18L18 6M6 6l12 12" 
                />
              ) : (
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={2} 
                  d="M4 6h16M4 12h16M4 18h16" 
                />
              )}
            </svg>
          </button>
        </div>
        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden pb-4">
            <div className="flex flex-col space-y-2">
              {isAuthenticated ? (
                <>
                  <NavLink 
                    to="/home" 
                    className={({ isActive }) => 
                      `px-4 py-3 rounded-lg transition-colors ${isActive ? 'bg-blue-700' : 'hover:bg-blue-700/50'}`
                    }
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Home
                  </NavLink>
                  <NavLink 
                    to="/dashboard" 
                    className={({ isActive }) => 
                      `px-4 py-3 rounded-lg transition-colors ${isActive ? 'bg-blue-700' : 'hover:bg-blue-700/50'}`
                    }
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Dashboard
                  </NavLink>
                  <NavLink 
                    to="/contact" 
                    className={({ isActive }) => 
                      `px-4 py-3 rounded-lg transition-colors ${isActive ? 'bg-blue-700' : 'hover:bg-blue-700/50'}`
                    }
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Contact Us
                  </NavLink>
                  <div className="border-t border-blue-400 pt-4 mt-2">
                    <div className="px-4 py-3 text-blue-200">
                      Logged in as: <span className="text-white font-semibold">{currentUser?.name}</span>
                    </div>
                    <Link 
                      to="/profile" 
                      className="block px-4 py-3 rounded-lg hover:bg-blue-700/50 transition-colors"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Profile
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-3 rounded-lg bg-red-500 hover:bg-red-600 transition-colors touch-manipulation"
                    >
                      Logout
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <NavLink 
                    to="/" 
                    className={({ isActive }) => 
                      `px-4 py-3 rounded-lg transition-colors ${isActive ? 'bg-blue-700' : 'hover:bg-blue-700/50'}`
                    }
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Home
                  </NavLink>
                  <NavLink 
                    to="/contact" 
                    className={({ isActive }) => 
                      `px-4 py-3 rounded-lg transition-colors ${isActive ? 'bg-blue-700' : 'hover:bg-blue-700/50'}`
                    }
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Contact Us
                  </NavLink>
                  <Link 
                    to="/login" 
                    className="block px-4 py-3 rounded-lg bg-blue-800 hover:bg-blue-900 transition-colors touch-manipulation"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Login
                  </Link>
                  <Link 
                    to="/signup" 
                    className="block px-4 py-3 rounded-lg bg-white text-primary hover:bg-blue-50 transition-colors touch-manipulation"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};
export default Navbar;
