/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import axios from '../utils/axiosSetup';
import { API_BASE_URL } from '../config';

const UserContext = createContext();

export const useUser = () => useContext(UserContext);

export const UserProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isLiveMode, setIsLiveMode] = useState(localStorage.getItem('tradox_is_live') === 'true');
  const [brokerConnected, setBrokerConnected] = useState(false);

  const logout = useCallback(() => {
    localStorage.removeItem('tradox_user_id');
    localStorage.removeItem('tradox_jwt');
    localStorage.removeItem('tradox_is_live');
    localStorage.removeItem('broker_access_token');
    localStorage.removeItem('broker_refresh_token');
    localStorage.removeItem('broker_expires_at');
    setUser(null);
    setProfile(null);
    setIsLiveMode(false);
  }, []);

  const fetchUserData = useCallback(async (userId) => {
    if (!userId) {
      setLoading(false);
      return;
    }
    try {
      const res = await axios.get(`${API_BASE_URL}/api/auth/me?user_id=${userId}`);
      setUser(res.data.user);
      setProfile(res.data.profile);
      
      const isMockUser = res.data.user.id === 'mock_web2_user' || res.data.user.id === 'tradox-sim-user';
      let dbModeIsLive = res.data.user.account_mode === 'live';
      
      if (isMockUser) {
        dbModeIsLive = localStorage.getItem('tradox_is_live') === 'true';
        res.data.user.account_mode = dbModeIsLive ? 'live' : 'demo';
        setUser(res.data.user);
      }
      
      setIsLiveMode(dbModeIsLive);
      localStorage.setItem('tradox_is_live', String(dbModeIsLive));
      
      // Rehydrate local broker state from valid tokens, else use backend status
      const localToken = localStorage.getItem('broker_access_token');
      const localExpiry = localStorage.getItem('broker_expires_at');
      
      if (localToken && localExpiry && Date.now() < parseInt(localExpiry, 10)) {
         setBrokerConnected(true);
      } else if (localToken) {
         // Has token but expired. Axios interceptor will auto-refresh it on first API call.
         setBrokerConnected(true);
      } else {
         setBrokerConnected(res.data.broker_connected);
      }
    } catch (err) {
      console.error("Failed to fetch user data", err);
      // Fallback for demo frontend mode if backend is unavailable
      if (!err.response) {
        setUser({
          id: userId,
          username: 'TradoxUser',
          email: 'user@tradox.ai',
          kyc_status: 'VERIFIED',
          account_mode: localStorage.getItem('tradox_is_live') === 'true' ? 'live' : 'demo',
          isPremium: false,
          subscription_plan: 'Free'
        });
        setProfile({
          risk_profile: 'MODERATE',
          trading_experience: 'INTERMEDIATE'
        });
        return;
      }
      logout();
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    // Check for saved user ID in local storage
    const savedUserId = localStorage.getItem('tradox_user_id');
    if (savedUserId) {
      fetchUserData(savedUserId);
    } else {
      setLoading(false);
    }
    
    const handleBrokerExpired = () => {
      console.log('[USER CONTEXT] Broker session completely expired. Disconnecting locally.');
      setBrokerConnected(false);
    };

    const handleUserExpired = () => {
      console.log('[USER CONTEXT] Platform user session expired. Logging out.');
      logout();
    };
    
    window.addEventListener('broker_session_expired', handleBrokerExpired);
    window.addEventListener('user_session_expired', handleUserExpired);
    return () => {
      window.removeEventListener('broker_session_expired', handleBrokerExpired);
      window.removeEventListener('user_session_expired', handleUserExpired);
    };
  }, [fetchUserData, logout]);

  const login = useCallback(async (username, password) => {
    try {
      const res = await axios.post(`${API_BASE_URL}/api/auth/login`, { username, password });
      localStorage.setItem('tradox_user_id', res.data.user_id);
      if (res.data.token) localStorage.setItem('tradox_jwt', res.data.token);
      await fetchUserData(res.data.user_id);
      if (!localStorage.getItem('tradox_jwt')) {
        return { success: false, error: 'Session initialization failed' };
      }
      return { success: true };
    } catch (err) {
      // Mock login for offline frontend simulation
      if (!err.response) {
        const dummyId = 'tradox-sim-user';
        localStorage.setItem('tradox_user_id', dummyId);
        await fetchUserData(dummyId);
        return { success: true };
      }
      return { success: false, error: err.response?.data?.detail || `Login failed` };
    }
  }, [fetchUserData]);

  const loginWithWallet = useCallback(async (token, userData) => {
    localStorage.setItem('tradox_jwt', token);
    localStorage.setItem('tradox_user_id', userData.walletAddress);
    
    // Stub ENS resolution (can be replaced with ethers.js/wagmi lookup)
    const mockEns = null; 

    setUser({
      id: userData.walletAddress,
      username: '', // Leave empty to force getDisplayName to fallback cleanly
      full_name: '',
      email: '',
      ensName: mockEns,
      kyc_status: 'UNVERIFIED',
      account_mode: isLiveMode ? 'live' : 'demo',
      isPremium: userData.isPremium,
      walletAddress: userData.walletAddress
    });
    
    setProfile({
      risk_profile: 'MODERATE',
      trading_experience: 'ADVANCED'
    });
    
    return { success: true };
  }, [isLiveMode]);

  const loginWithGoogle = useCallback(async (credential) => {
    try {
      const res = await axios.post(`${API_BASE_URL}/api/auth/google`, { credential });
      localStorage.setItem('tradox_user_id', res.data.user_id);
      if (res.data.token) localStorage.setItem('tradox_jwt', res.data.token);
      await fetchUserData(res.data.user_id);
      if (!localStorage.getItem('tradox_jwt')) {
        return { success: false, error: 'Failed to retrieve authenticated profile session' };
      }
      return { success: true };
    } catch (err) {
      // Mock Google login for offline frontend simulation when backend is down.
      if (!err.response) {
        const dummyId = 'tradox-sim-user';
        localStorage.setItem('tradox_user_id', dummyId);
        await fetchUserData(dummyId);
        return { success: true };
      }
      return { success: false, error: err.response?.data?.detail || 'Google sign-in failed' };
    }
  }, [fetchUserData]);

  const loginDemo = useCallback(async () => {
    try {
      const res = await axios.post(`${API_BASE_URL}/api/auth/demo`);
      localStorage.setItem('tradox_user_id', res.data.user_id);
      if (res.data.token) localStorage.setItem('tradox_jwt', res.data.token);
      await fetchUserData(res.data.user_id);
      return { success: true };
    } catch (err) {
      console.warn('Backend demo login error, falling back to simulated user:', err);
      const dummyId = 'tradox-sim-user';
      localStorage.setItem('tradox_user_id', dummyId);
      await fetchUserData(dummyId);
      return { success: true };
    }
  }, [fetchUserData]);

  const register = useCallback(async (userData) => {
    try {
      await axios.post(`${API_BASE_URL}/api/auth/register`, userData);
      return { success: true };
    } catch (err) {
      // Mock registration for offline frontend simulation
      if (!err.response) {
        return { success: true };
      }
      return { success: false, error: err.response?.data?.detail || `Registration failed` };
    }
  }, []);

  const toggleMode = useCallback(async () => {
    if (!user) return { success: false, error: 'User not logged in' };
    const newMode = isLiveMode ? 'demo' : 'live';
    try {
      await axios.post(`${API_BASE_URL}/api/profile/update?user_id=${user.id}`, {
        account_mode: newMode
      });
      setIsLiveMode(!isLiveMode);
      localStorage.setItem('tradox_is_live', String(!isLiveMode));
      setUser({ ...user, account_mode: newMode });
      window.dispatchEvent(new Event('broker_token_updated'));
      return { success: true };
    } catch (err) {
      console.warn('Backend failed to switch mode, falling back to local state:', err);
      // Mock toggle for offline frontend simulation or if DB times out
      setIsLiveMode(!isLiveMode);
      localStorage.setItem('tradox_is_live', String(!isLiveMode));
      setUser({ ...user, account_mode: newMode });
      window.dispatchEvent(new Event('broker_token_updated'));
      return { success: true };
    }
  }, [isLiveMode, user]);

  const upgradeToPremium = useCallback((plan, expiry) => {
    if (user) {
      setUser({ ...user, isPremium: true, subscription_plan: plan, premium_expiry: expiry });
    }
  }, [user]);

  const refreshUser = useCallback(() => {
    if (user?.id) fetchUserData(user.id);
  }, [user, fetchUserData]);

  const contextValue = useMemo(() => ({
    user, 
    profile, 
    loading, 
    isLiveMode, 
    brokerConnected, 
    login,
    loginWithWallet,
    loginWithGoogle,
    loginDemo,
    register,
    logout, 
    toggleMode,
    upgradeToPremium,
    refreshUser
  }), [
    user, 
    profile, 
    loading, 
    isLiveMode, 
    brokerConnected, 
    login, 
    loginWithWallet, 
    loginWithGoogle, 
    loginDemo,
    register, 
    logout, 
    toggleMode, 
    upgradeToPremium, 
    refreshUser
  ]);

  return (
    <UserContext.Provider value={contextValue}>
      {children}
    </UserContext.Provider>
  );
};
