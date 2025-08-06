import React, { useState, useEffect } from 'react';
import './App.css';
import WorshipScreen from './components/WorshipScreen';
import ExploreScreen from './components/ExploreScreen';
import MyShrineScreen from './components/MyShrineScreen';
import ProfileScreen from './components/ProfileScreen';

function ShrineVillageApp() {
  const [activeTab, setActiveTab] = useState('worship');
  const [playerData, setPlayerData] = useState({
    level: 1,
    energy: 11,
    itemsPlaced: 11,
    maxItems: 300,
    shrineSize: 12,
    coins: 50,
    experience: 150,
    streak: 3,
    nftCollection: []
  });

  const [shrine, setShrine] = useState({
    grid: Array(144).fill(null),
    name: "⛩️ 神聖な神社",
    theme: "classic"
  });

  const [shrineName, setShrineName] = useState("⛩️ 神聖な神社");
  const [account] = useState(null);
  const [isConnected] = useState(false);

  useEffect(() => {
    const savedData = localStorage.getItem('shrineVillageData');
    if (savedData) {
      const parsed = JSON.parse(savedData);
      setPlayerData(prev => ({ ...prev, ...parsed.playerData }));
      setShrine(prev => ({ ...prev, ...parsed.shrine }));
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('shrineVillageData', JSON.stringify({
      playerData,
      shrine
    }));
  }, [playerData, shrine]);

  // Player data management functions
  const updatePlayerData = (newData) => {
    setPlayerData(prev => ({ ...prev, ...newData }));
  };

  const addCulturalCapital = (amount) => {
    setPlayerData(prev => ({
      ...prev,
      coins: prev.coins + amount,
      experience: prev.experience + amount * 2
    }));
  };

  const addWorshipCount = () => {
    setPlayerData(prev => ({
      ...prev,
      streak: prev.streak + 1,
      experience: prev.experience + 10
    }));
  };

  const addNFT = (nft) => {
    setPlayerData(prev => ({
      ...prev,
      nftCollection: [...prev.nftCollection, nft]
    }));
  };

  const tabs = [
    { id: 'worship', icon: '🙏', label: '参拝' },
    { id: 'explore', icon: '🗺️', label: '探索' },
    { id: 'build', icon: '🏗️', label: '建設' },
    { id: 'profile', icon: '👤', label: 'プロフィール' }
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'worship': 
        return (
          <WorshipScreen 
            playerData={playerData}
            addCulturalCapital={addCulturalCapital}
            addWorshipCount={addWorshipCount}
            addNFT={addNFT}
            shrineName={shrineName}
            setShrineName={setShrineName}
          />
        );
      case 'explore': 
        return (
          <ExploreScreen 
            playerData={playerData}
            addCulturalCapital={addCulturalCapital}
            addNFT={addNFT}
          />
        );
      case 'build': 
        return (
          <MyShrineScreen 
            playerData={playerData}
            updatePlayerData={updatePlayerData}
            addNFT={addNFT}
          />
        );
      case 'profile': 
        return (
          <ProfileScreen 
            playerData={playerData}
            account={account}
            isConnected={isConnected}
          />
        );
      default: 
        return (
          <WorshipScreen 
            playerData={playerData}
            addCulturalCapital={addCulturalCapital}
            addWorshipCount={addWorshipCount}
            addNFT={addNFT}
            shrineName={shrineName}
            setShrineName={setShrineName}
          />
        );
    }
  };

  return (
    <div className="shrine-village-app mobile-app">
      {/* Main Content */}
      <div className="app-content">
        {renderTabContent()}
      </div>

      {/* Bottom Tab Navigation */}
      <div className="bottom-tabs">
        {tabs.map(tab => (
          <button
            key={tab.id}
            className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            <span className="tab-icon">{tab.icon}</span>
            <span className="tab-label">{tab.label}</span>
          </button>
        ))}
      </div>

    </div>
  );
}

export default ShrineVillageApp;