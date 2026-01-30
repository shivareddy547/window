import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import AuthService from '../services/AuthService';
import Navbar from '../components/Navbar';

// Types for the Window/Door Designer
interface Panel {
  id: string;
  type: 'fixed' | 'sliding';
  widthPercent: number;
}

interface Dimensions {
  width: number;
  height: number;
}

interface Material {
  id: string;
  name: string;
  basePrice: number;
  colorClass: string;
  texture: string;
}

interface GlassType {
  id: string;
  name: string;
  pricePerSqm: number;
  opacity: number;
}

interface PriceBreakdown {
  materialCost: number;
  glassCost: number;
  panelsCost: number;
  total: number;
}

interface SavedDesign {
  id: number;
  name: string;
  date: string;
  config: {
    dimensions: Dimensions;
    panels: Panel[];
    selectedMaterialId: string;
    selectedGlassId: string;
  };
  previewPrice: number;
}

// Mock Data for Materials
const MATERIALS: Material[] = [
  { id: 'upvc_white', name: 'uPVC White', basePrice: 150, colorClass: 'bg-gray-50', texture: 'smooth' },
  { id: 'upvc_woodgrain', name: 'uPVC Woodgrain', basePrice: 180, colorClass: 'bg-amber-50', texture: 'wood' },
  { id: 'aluminium_white', name: 'Aluminium White', basePrice: 250, colorClass: 'bg-slate-100', texture: 'metallic' },
  { id: 'aluminium_anthracite', name: 'Aluminium Anthracite', basePrice: 280, colorClass: 'bg-gray-700', texture: 'metallic' },
];

// Mock Data for Glass
const GLASS_TYPES: GlassType[] = [
  { id: 'single_clear', name: 'Single Clear', pricePerSqm: 50, opacity: 0.1 },
  { id: 'double_clear', name: 'Double Glazed Clear', pricePerSqm: 120, opacity: 0.15 },
  { id: 'double_tinted', name: 'Double Glazed Tinted', pricePerSqm: 140, opacity: 0.4 },
  { id: 'triple_low_e', name: 'Triple Low-E', pricePerSqm: 200, opacity: 0.2 },
];

const Dashboard: React.FC = () => {
  const user = AuthService.getCurrentUser();

  // -- State Management --
  
  // Dimensions state
  const [dimensions, setDimensions] = useState<Dimensions>({
    width: 2000,
    height: 1500
  });

  // Panels state
  const [panels, setPanels] = useState<Panel[]>([
    { id: '1', type: 'fixed', widthPercent: 50 },
    { id: '2', type: 'sliding', widthPercent: 50 }
  ]);

  const [selectedPanelId, setSelectedPanelId] = useState<string | null>(null);

  // Material & Glass Selection State
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(MATERIALS[0].id);
  const [selectedGlassId, setSelectedGlassId] = useState<string>(GLASS_TYPES[1].id);

  // Pricing State
  const [pricing, setPricing] = useState<PriceBreakdown>({
    materialCost: 0,
    glassCost: 0,
    panelsCost: 0,
    total: 0
  });
  const [isCalculating, setIsCalculating] = useState<boolean>(false);

  // Dragging state (Resizing)
  const [dragState, setDragState] = useState<{
    isDragging: boolean;
    panelIndex: number | null;
    startX: number;
    startWidths: number[];
  }>({
    isDragging: false,
    panelIndex: null,
    startX: 0,
    startWidths: []
  });

  const canvasRef = useRef<HTMLDivElement>(null);

  // -- Mobile UX State --
  const [mobileTab, setMobileTab] = useState<'panels' | 'specs' | 'view' | 'quote'>('panels');

  // -- Save & Load State --
  const [savedDesigns, setSavedDesigns] = useState<SavedDesign[]>([]);
  const [showSavedModal, setShowSavedModal] = useState<boolean>(false);
  const [designName, setDesignName] = useState<string>('My Window Design');

  // -- Preview & Export State --
  const [showPreviewModal, setShowPreviewModal] = useState<boolean>(false);

  // -- Advanced 3D & View Settings State --
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [rotation, setRotation] = useState({ pitch: 0, yaw: 0 }); // Pitch: X-axis, Yaw: Y-axis
  const [zoom, setZoom] = useState(1);
  const [showGrid, setShowGrid] = useState(false);
  const [showMeasurements, setShowMeasurements] = useState(true);

  // Load saved designs on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('windowDesigns');
      if (saved) {
        setSavedDesigns(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to load saved designs', e);
    }
  }, []);

  // Derived values
  const selectedMaterial = useMemo(() => MATERIALS.find(m => m.id === selectedMaterialId) || MATERIALS[0], [selectedMaterialId]);
  const selectedGlass = useMemo(() => GLASS_TYPES.find(g => g.id === selectedGlassId) || GLASS_TYPES[0], [selectedGlassId]);

  // -- Handlers: Dimension Controls --

  const handleDimensionChange = (field: keyof Dimensions, value: string) => {
    const numValue = parseInt(value) || 0;
    setDimensions(prev => ({ ...prev, [field]: numValue }));
  };

  // -- Handlers: Material & Glass Selection --
  const handleMaterialChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedMaterialId(e.target.value);
  };

  const handleGlassChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedGlassId(e.target.value);
  };

  // -- Handlers: Panel Management --

  const addPanel = (type: 'fixed' | 'sliding') => {
    const newPanel: Panel = {
      id: Date.now().toString(),
      type,
      widthPercent: 20
    };
    setPanels(prev => {
      const updated = [...prev, newPanel];
      return normalizePanelWidths(updated);
    });
  };

  const removePanel = (id: string) => {
    if (panels.length <= 1) return;
    setPanels(prev => {
      const updated = prev.filter(p => p.id !== id);
      return normalizePanelWidths(updated);
    });
  };

  const togglePanelType = (id: string) => {
    setPanels(prev => prev.map(p => 
      p.id === id ? { ...p, type: p.type === 'fixed' ? 'sliding' : 'fixed' } : p
    ));
  };

  const normalizePanelWidths = (currentPanels: Panel[]): Panel[] => {
    const total = currentPanels.reduce((sum, p) => sum + p.widthPercent, 0);
    if (total === 0) return currentPanels;
    return currentPanels.map(p => ({
      ...p,
      widthPercent: (p.widthPercent / total) * 100
    }));
  };

  // -- Save & Load Handlers --
  const handleSaveDesign = () => {
    const newDesign: SavedDesign = {
      id: Date.now(),
      name: designName || `Design ${new Date().toLocaleDateString()}`,
      date: new Date().toISOString(),
      config: {
        dimensions,
        panels,
        selectedMaterialId,
        selectedGlassId
      },
      previewPrice: pricing.total
    };

    const updated = [newDesign, ...savedDesigns];
    setSavedDesigns(updated);
    localStorage.setItem('windowDesigns', JSON.stringify(updated));
    setShowSavedModal(false);
    alert('Design saved successfully!');
  };

  const handleLoadDesign = (design: SavedDesign) => {
    setDimensions(design.config.dimensions);
    setPanels(design.config.panels);
    setSelectedMaterialId(design.config.selectedMaterialId);
    setSelectedGlassId(design.config.selectedGlassId);
    setShowSavedModal(false);
  };

  const handleDeleteDesign = (id: number) => {
    const updated = savedDesigns.filter(d => d.id !== id);
    setSavedDesigns(updated);
    localStorage.setItem('windowDesigns', JSON.stringify(updated));
  };

  // -- Export Handlers --
  const handleExportQuote = () => {
    const quoteData = `
    WINDOW & DOOR QUOTATION
    =======================
    Date: ${new Date().toLocaleDateString()}
    Dimensions: ${dimensions.width}mm x ${dimensions.height}mm
    Material: ${selectedMaterial.name}
    Glass: ${selectedGlass.name}
    Panels: ${panels.length} (${panels.map(p => p.type).join(', ')})
    
    COST BREAKDOWN
    --------------
    Material: $${pricing.materialCost}
    Glass: $${pricing.glassCost}
    Hardware: $${pricing.panelsCost}
    
    TOTAL ESTIMATE: $${pricing.total}
    `;
    
    const blob = new Blob([quoteData], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quotation-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // -- Handlers: Pricing Calculation --
  
  useEffect(() => {
    setIsCalculating(true);
    
    const timer = setTimeout(() => {
      const areaSqM = (dimensions.width * dimensions.height) / 1000000;
      
      const materialCost = areaSqM * selectedMaterial.basePrice;
      const glassCost = areaSqM * selectedGlass.pricePerSqm;
      const panelsCost = panels.length * 50;

      const total = materialCost + glassCost + panelsCost;

      setPricing({
        materialCost: Math.round(materialCost),
        glassCost: Math.round(glassCost),
        panelsCost: Math.round(panelsCost),
        total: Math.round(total)
      });
      setIsCalculating(false);
    }, 600);

    return () => clearTimeout(timer);
  }, [dimensions, panels, selectedMaterial, selectedGlass]);

  // -- Handlers: Canvas Drag Resizing --

  const handleDragStart = (e: React.MouseEvent | React.TouchEvent, index: number) => {
    // Prevent interaction if in 3D rotation mode (optional choice, but safer for UX)
    if (viewMode === '3d') return;

    e.preventDefault();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    
    setDragState({
      isDragging: true,
      panelIndex: index,
      startX: clientX,
      startWidths: panels.map(p => p.widthPercent)
    });
  };

  const handleDragMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!dragState.isDragging || dragState.panelIndex === null || viewMode === '3d') return;

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const deltaX = clientX - dragState.startX;
    const containerWidth = canvasRef.current?.offsetWidth || 1000;
    const deltaPercent = (deltaX / containerWidth) * 100;

    setPanels(prevPanels => {
      const newWidths = [...dragState.startWidths];
      const idx = dragState.panelIndex!;
      let change = deltaPercent;
      
      // Constraints for resizing
      if (newWidths[idx] + change < 5) change = 5 - newWidths[idx];
      if (idx + 1 < newWidths.length && newWidths[idx + 1] - change < 5) change = newWidths[idx + 1] - 5;

      newWidths[idx] += change;
      newWidths[idx + 1] -= change;

      return prevPanels.map((p, i) => ({ ...p, widthPercent: newWidths[i] }));
    });
  }, [dragState, canvasRef, viewMode]);

  const handleDragEnd = useCallback(() => {
    setDragState(prev => ({ ...prev, isDragging: false, panelIndex: null }));
  }, []);

  useEffect(() => {
    if (dragState.isDragging) {
      window.addEventListener('mousemove', handleDragMove);
      window.addEventListener('mouseup', handleDragEnd);
      window.addEventListener('touchmove', handleDragMove);
      window.addEventListener('touchend', handleDragEnd);
      
      return () => {
        window.removeEventListener('mousemove', handleDragMove);
        window.removeEventListener('mouseup', handleDragEnd);
        window.removeEventListener('touchmove', handleDragMove);
        window.removeEventListener('touchend', handleDragEnd);
      };
    }
  }, [dragState.isDragging, handleDragMove, handleDragEnd]);

  // -- Render Helpers --

  const getPanelStyle = (panel: Panel) => {
    const isSelected = panel.id === selectedPanelId;
    const baseStyle = "h-full border-r border-gray-300 relative flex items-center justify-center transition-colors duration-300";
    const materialStyle = selectedMaterial.colorClass;
    const selectedStyle = isSelected ? "ring-2 ring-inset ring-blue-500 z-10" : "";
    return `${baseStyle} ${materialStyle} ${selectedStyle}`;
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans pb-20 lg:pb-0">
      <Navbar />
      
      <div className="container mx-auto px-2 md:px-4 py-4 lg:py-6 flex-grow flex flex-col">
        {/* Header */}
        <div className="mb-4 lg:mb-6 flex flex-col md:flex-row justify-between items-start md:items-end gap-3">
          <div className="px-2 lg:px-0">
            <h1 className="text-xl lg:text-3xl font-bold text-gray-800 tracking-tight">Window & Door Designer</h1>
            <p className="text-gray-500 text-xs lg:text-sm mt-1">Design, customize, and price your solution</p>
          </div>
          
          {/* Desktop Action Buttons */}
          <div className="hidden md:flex gap-2">
            <button
              onClick={() => setShowSavedModal(true)}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 active:scale-95 transition-all"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
              Saved Designs
            </button>
            <button
              onClick={() => setShowPreviewModal(true)}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 border border-transparent rounded-lg text-sm font-medium text-white shadow-sm hover:bg-blue-700 active:scale-95 transition-all"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
              Preview Quote
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 h-full">
          
          {/* LEFT: Canvas Area */}
          <div className="flex-grow bg-white rounded-xl lg:rounded-2xl shadow-sm border border-gray-200 p-2 lg:p-8 flex flex-col items-center justify-center relative touch-manipulation order-1 lg:order-1 overflow-hidden">
            
            {/* Grid Background */}
            {showGrid && (
              <div 
                className="absolute inset-0 pointer-events-none opacity-20"
                style={{
                  backgroundImage: 'linear-gradient(#000 1px, transparent 1px), linear-gradient(90deg, #000 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                  zIndex: 0
                }}
              />
            )}

            {/* View Controls Overlay (Desktop) */}
            <div className="absolute top-3 right-3 lg:top-4 lg:right-4 flex gap-1 bg-white/90 backdrop-blur border border-gray-200 rounded-lg p-1 z-30 shadow-sm">
              <button 
                onClick={() => { setViewMode('2d'); setRotation({ pitch: 0, yaw: 0 }); setZoom(1); }}
                className={`p-1.5 rounded transition-colors ${viewMode === '2d' ? 'bg-blue-100 text-blue-600' : 'text-gray-500 hover:bg-gray-100'}`}
                title="2D View"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
              </button>
              <button 
                onClick={() => setViewMode('3d')}
                className={`p-1.5 rounded transition-colors ${viewMode === '3d' ? 'bg-blue-100 text-blue-600' : 'text-gray-500 hover:bg-gray-100'}`}
                title="3D View"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
              </button>
              <div className="w-px bg-gray-300 mx-1"></div>
              <button 
                onClick={() => setShowGrid(!showGrid)}
                className={`p-1.5 rounded transition-colors ${showGrid ? 'bg-blue-100 text-blue-600' : 'text-gray-500 hover:bg-gray-100'}`}
                title="Toggle Grid"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" /></svg>
              </button>
            </div>

            {/* Real-time dimensions display overlay */}
            {showMeasurements && (
              <div className="absolute top-3 left-3 lg:top-4 lg:left-4 bg-white/95 backdrop-blur border border-gray-200 px-2 py-1 lg:px-3 lg:py-1 rounded text-[10px] lg:text-xs font-mono text-gray-600 z-10 pointer-events-none shadow-sm select-none">
                W: {dimensions.width}mm x H: {dimensions.height}mm
              </div>
            )}

            {/* 3D Control Hint */}
            {viewMode === '3d' && (
              <div className="absolute bottom-3 left-0 right-0 text-center z-20 pointer-events-none">
                <span className="bg-black/70 text-white text-[10px] px-2 py-1 rounded-full backdrop-blur-sm">
                  Use sidebar to rotate view
                </span>
              </div>
            )}

            {/* The Design Canvas Wrapper */}
            <div className="relative w-full h-48 md:h-64 lg:h-96 flex items-center justify-center perspective-container">
              {/* Transform Container for 3D */}
              <div 
                ref={canvasRef}
                className="bg-gray-100 border-4 border-gray-400 relative rounded shadow-inner flex transition-transform duration-100 ease-out origin-center"
                style={{ 
                  maxWidth: '100%', 
                  maxHeight: '600px',
                  width: `${Math.min(100, 100 / zoom)}%`, // Adjust for zoom scaling
                  height: `${Math.min(100, 100 / zoom)}%`,
                  transform: viewMode === '3d' 
                    ? `perspective(1200px) rotateX(${rotation.pitch}deg) rotateY(${rotation.yaw}deg) scale(${zoom})`
                    : `scale(${zoom})`,
                  transformStyle: 'preserve-3d',
                  boxShadow: viewMode === '3d' 
                    ? `20px 20px 50px rgba(0,0,0,0.3), -5px 0 10px rgba(0,0,0,0.1)` 
                    : 'inset 0 0 20px rgba(0,0,0,0.05)',
                  // Simulating frame depth in 3D mode
                  borderBottomWidth: viewMode === '3d' ? '12px' : '4px',
                  borderBottomColor: viewMode === '3d' ? '#9ca3af' : '#9ca3af', // Darker bottom for depth
                }}
              >
                {panels.map((panel, index) => (
                  <div
                    key={panel.id}
                    className={getPanelStyle(panel)}
                    style={{ 
                      width: `${panel.widthPercent}%`,
                      // Add depth to panels in 3D
                      boxShadow: viewMode === '3d' ? 'inset 0 0 10px rgba(0,0,0,0.1)' : 'none'
                    }}
                    onClick={() => setSelectedPanelId(panel.id)}
                    role="button"
                    tabIndex={0}
                  >
                    <div 
                      className="absolute inset-0 pointer-events-none bg-blue-900 transition-opacity duration-300"
                      style={{ opacity: selectedGlass.opacity }}
                    ></div>
                    {/* Glass reflection effect in 3D */}
                    {viewMode === '3d' && (
                      <div className="absolute inset-0 pointer-events-none bg-gradient-to-br from-white/30 to-transparent opacity-40"></div>
                    )}
                    <div className="text-center pointer-events-none z-10 opacity-60 mix-blend-multiply select-none">
                      {panel.type === 'sliding' ? (
                        <svg className="w-6 h-6 lg:w-8 lg:h-8 mx-auto text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" /></svg>
                      ) : (
                        <div className="w-6 h-6 lg:w-8 lg:h-8 border-2 border-gray-600 mx-auto"></div>
                      )}
                      <span className="text-[8px] lg:text-[10px] uppercase mt-1 block text-gray-700">{panel.type}</span>
                    </div>
                  </div>
                ))}

                {/* Drag Handles (Only in 2D) */}
                {viewMode === '2d' && panels.map((_, index) => {
                  if (index === panels.length - 1) return null;
                  return (
                    <div
                      key={`handle-${index}`}
                      className="absolute top-0 bottom-0 w-8 md:w-8 lg:w-8 cursor-col-resize z-20 flex items-center justify-center group touch-manipulation"
                      style={{ left: `${panels.slice(0, index + 1).reduce((acc, p) => acc + p.widthPercent, 0)}%` }}
                      onMouseDown={(e) => handleDragStart(e, index)}
                      onTouchStart={(e) => handleDragStart(e, index)}
                      aria-label="Resize panel handle"
                    >
                      <div className="w-1 h-8 lg:h-10 bg-gray-400 rounded-full group-hover:bg-blue-600 group-hover:h-12 transition-all shadow-sm"></div>
                    </div>
                  );
                })}
              </div>
            </div>
            
            <div className="mt-3 text-[10px] lg:text-xs text-gray-400 text-center select-none px-2">
              {viewMode === '2d' ? 'Drag handles to resize • Tap to select' : '3D View Active'}
            </div>
          </div>

          {/* RIGHT: Controls */}
          <div className="w-full lg:w-80 xl:w-96 flex-shrink-0 flex flex-col order-2 lg:order-2">
            
            {/* Mobile Tab Navigation */}
            <nav className="lg:hidden flex bg-white border-b border-gray-200 rounded-t-xl mb-0 overflow-x-auto sticky top-0 z-20 shadow-sm">
              {[
                { id: 'panels' as const, label: 'Panels', icon: 'M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z' },
                { id: 'specs' as const, label: 'Specs', icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z' },
                { id: 'view' as const, label: 'View', icon: 'M15 12a3 3 0 11-6 0 3 3 0 016 0z' },
                { id: 'quote' as const, label: 'Quote', icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setMobileTab(tab.id)}
                  className={`flex-1 min-w-[70px] py-3 px-3 flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors border-b-2 ${
                    mobileTab === tab.id 
                      ? 'border-blue-600 text-blue-600 bg-blue-50/50' 
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <svg className={`w-5 h-5 ${mobileTab === tab.id ? 'text-blue-600' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tab.icon} />
                  </svg>
                  {tab.label}
                </button>
              ))}
            </nav>

            <div className="bg-white rounded-b-xl lg:rounded-xl shadow-sm border border-t-0 lg:border-t border-gray-200 flex-grow flex flex-col overflow-hidden max-h-[calc(100vh-320px)] lg:max-h-none">
              
              {/* SCROLLABLE CONTENT AREA */}
              <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4 lg:space-y-4 custom-scrollbar">
                
                {/* PANEL MANAGEMENT TAB */}
                <section className={`${mobileTab === 'panels' ? 'block' : 'hidden'} lg:block`}>
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="text-xs lg:text-sm font-bold text-gray-700 uppercase tracking-wider">Panel Layout</h3>
                    <span className="text-[10px] lg:text-xs bg-gray-100 px-2 py-0.5 rounded text-gray-600 font-medium">{panels.length} sections</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mb-4">
                    <button
                      onClick={() => addPanel('fixed')}
                      className="py-2 px-3 bg-gray-50 hover:bg-gray-100 active:bg-gray-200 border border-gray-200 rounded-lg text-xs lg:text-sm text-gray-700 font-medium transition-all flex items-center justify-center gap-1"
                    >
                      <svg className="w-3 h-3 lg:w-4 lg:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                      Fixed
                    </button>
                    <button
                      onClick={() => addPanel('sliding')}
                      className="py-2 px-3 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 border border-blue-200 rounded-lg text-xs lg:text-sm text-blue-700 font-medium transition-all flex items-center justify-center gap-1"
                    >
                      <svg className="w-3 h-3 lg:w-4 lg:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                      Sliding
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {panels.map((panel, index) => (
                      <div 
                        key={panel.id}
                        className={`flex items-center justify-between p-2.5 lg:p-3 border rounded-lg transition-all cursor-pointer select-none ${panel.id === selectedPanelId ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:bg-gray-50'}`}
                        onClick={() => setSelectedPanelId(panel.id)}
                      >
                        <div className="flex items-center gap-2 lg:gap-3">
                          <span className="text-gray-400 text-[10px] lg:text-xs font-mono w-4">#{index + 1}</span>
                          <div>
                            <p className="text-xs lg:text-sm font-medium text-gray-800 capitalize">{panel.type}</p>
                            <p className="text-[10px] lg:text-xs text-gray-500">{Math.round(panel.widthPercent)}% width</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 lg:gap-1">
                          <button
                            onClick={(e) => { e.stopPropagation(); togglePanelType(panel.id); }}
                            className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-100 rounded-full transition-colors"
                            title="Toggle Type"
                          >
                            <svg className="w-3 h-3 lg:w-4 lg:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); removePanel(panel.id); }}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-100 rounded-full transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Remove Panel"
                            disabled={panels.length <= 1}
                          >
                            <svg className="w-3 h-3 lg:w-4 lg:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* SPECS TAB */}
                <section className={`${mobileTab === 'specs' ? 'block' : 'hidden'} lg:block`}>
                  <h3 className="text-xs lg:text-sm font-bold text-gray-700 uppercase tracking-wider mb-3">Dimensions & Materials</h3>
                  
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] lg:text-xs text-gray-600 mb-1 font-medium">Width (mm)</label>
                        <input
                          type="number"
                          value={dimensions.width}
                          onChange={(e) => handleDimensionChange('width', e.target.value)}
                          className="w-full px-2.5 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-xs lg:text-sm transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] lg:text-xs text-gray-600 mb-1 font-medium">Height (mm)</label>
                        <input
                          type="number"
                          value={dimensions.height}
                          onChange={(e) => handleDimensionChange('height', e.target.value)}
                          className="w-full px-2.5 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-xs lg:text-sm transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] lg:text-xs text-gray-600 mb-1 font-medium">Frame Material</label>
                      <select
                        value={selectedMaterialId}
                        onChange={handleMaterialChange}
                        className="w-full px-2.5 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all bg-white text-xs lg:text-sm appearance-none bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%236b7280%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E')] bg-[length:0.7em] bg-[right_0.7rem_center] bg-no-repeat"
                      >
                        {MATERIALS.map(mat => (
                          <option key={mat.id} value={mat.id}>{mat.name}</option>
                        ))}
                      </select>
                      <div className="mt-2 flex items-center gap-2">
                        <div className={`w-5 h-5 rounded border border-gray-300 shadow-sm ${selectedMaterial.colorClass}`}></div>
                        <span className="text-[10px] text-gray-500">Color Preview</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] lg:text-xs text-gray-600 mb-1 font-medium">Glass Type</label>
                      <select
                        value={selectedGlassId}
                        onChange={handleGlassChange}
                        className="w-full px-2.5 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all bg-white text-xs lg:text-sm appearance-none bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%236b7280%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E')] bg-[length:0.7em] bg-[right_0.7rem_center] bg-no-repeat"
                      >
                        {GLASS_TYPES.map(glass => (
                          <option key={glass.id} value={glass.id}>{glass.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </section>

                {/* VIEW & TOOLS TAB (NEW) */}
                <section className={`${mobileTab === 'view' ? 'block' : 'hidden'} lg:block`}>
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="text-xs lg:text-sm font-bold text-gray-700 uppercase tracking-wider">Advanced View</h3>
                    <span className="text-[10px] text-blue-600 font-medium">{viewMode.toUpperCase()}</span>
                  </div>

                  <div className="space-y-4">
                    {/* View Mode Toggle */}
                    <div className="bg-gray-50 p-1 rounded-lg flex">
                      <button
                        onClick={() => { setViewMode('2d'); setRotation({ pitch: 0, yaw: 0 }); }}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${viewMode === '2d' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500'}`}
                      >
                        2D Plan
                      </button>
                      <button
                        onClick={() => setViewMode('3d')}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${viewMode === '3d' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500'}`}
                      >
                        3D Model
                      </button>
                    </div>

                    {/* 3D Controls */}
                    {viewMode === '3d' && (
                      <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                        <div>
                          <div className="flex justify-between mb-1">
                            <label className="text-[10px] lg:text-xs text-gray-600">Tilt (X-Axis)</label>
                            <span className="text-[10px] text-gray-400">{rotation.pitch}°</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="60"
                            value={rotation.pitch}
                            onChange={(e) => setRotation(prev => ({ ...prev, pitch: parseInt(e.target.value) }))}
                            className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between mb-1">
                            <label className="text-[10px] lg:text-xs text-gray-600">Rotation (Y-Axis)</label>
                            <span className="text-[10px] text-gray-400">{rotation.yaw}°</span>
                          </div>
                          <input
                            type="range"
                            min="-45"
                            max="45"
                            value={rotation.yaw}
                            onChange={(e) => setRotation(prev => ({ ...prev, yaw: parseInt(e.target.value) }))}
                            className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                          />
                        </div>
                      </div>
                    )}

                    {/* Zoom Control */}
                    <div>
                      <div className="flex justify-between mb-1">
                        <label className="text-[10px] lg:text-xs text-gray-600">Zoom Level</label>
                        <span className="text-[10px] text-gray-400">{Math.round(zoom * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0.5"
                        max="1.5"
                        step="0.1"
                        value={zoom}
                        onChange={(e) => setZoom(parseFloat(e.target.value))}
                        className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                      />
                    </div>

                    {/* Visual Toggles */}
                    <div className="space-y-2 pt-2 border-t border-gray-100">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-700">Show Grid</span>
                        <button
                          onClick={() => setShowGrid(!showGrid)}
                          className={`w-10 h-5 rounded-full p-1 transition-colors duration-200 ease-in-out ${showGrid ? 'bg-blue-600' : 'bg-gray-300'}`}
                        >
                          <div className={`bg-white w-3 h-3 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${showGrid ? 'translate-x-5' : 'translate-x-0'}`}></div>
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-700">Dimensions Overlay</span>
                        <button
                          onClick={() => setShowMeasurements(!showMeasurements)}
                          className={`w-10 h-5 rounded-full p-1 transition-colors duration-200 ease-in-out ${showMeasurements ? 'bg-blue-600' : 'bg-gray-300'}`}
                        >
                          <div className={`bg-white w-3 h-3 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${showMeasurements ? 'translate-x-5' : 'translate-x-0'}`}></div>
                        </button>
                      </div>
                    </div>
                  </div>
                </section>

                {/* QUOTE TAB */}
                <section className={`${mobileTab === 'quote' ? 'block' : 'hidden'} lg:block`}>
                  <div className="bg-gradient-to-br from-gray-50 to-white rounded-xl border border-gray-200 p-4 relative overflow-hidden">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="text-xs lg:text-sm font-bold text-gray-700 uppercase tracking-wider">Pricing</h3>
                      {isCalculating && (
                        <div className="flex items-center gap-1 text-[10px] text-blue-500">
                          <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Recalculating
                        </div>
                      )}
                    </div>
                    
                    <div className="space-y-1.5 mb-3 text-xs lg:text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-500">Material</span>
                        <span className="text-gray-800 font-medium">${pricing.materialCost}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">Glass</span>
                        <span className="text-gray-800 font-medium">${pricing.glassCost}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">Hardware</span>
                        <span className="text-gray-800 font-medium">${pricing.panelsCost}</span>
                      </div>
                    </div>

                    <div className="border-t border-gray-200 pt-2 lg:pt-3 flex justify-between items-end">
                      <span className="text-xs lg:text-sm text-gray-700 font-semibold">Total</span>
                      <span className="text-xl lg:text-2xl font-bold text-blue-600 leading-none">
                        {isCalculating ? '...' : `$${pricing.total}`}
                      </span>
                    </div>
                  </div>

                  {/* Mobile Action Buttons inside Quote Tab */}
                  <div className="mt-4 space-y-2 lg:hidden">
                    <button
                      onClick={() => setShowSavedModal(true)}
                      className="w-full py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-700 shadow-sm flex items-center justify-center gap-2 active:bg-gray-50"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
                      Save Design
                    </button>
                    <button
                      onClick={() => setShowPreviewModal(true)}
                      className="w-full py-2.5 bg-blue-600 border border-transparent rounded-lg text-xs font-medium text-white shadow-sm flex items-center justify-center gap-2 active:bg-blue-700"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                      Preview & Export
                    </button>
                  </div>
                </section>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Action Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-3 z-40 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]">
        <div className="flex gap-3">
          <button
            onClick={() => setShowSavedModal(true)}
            className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 active:bg-gray-200"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
            Save
          </button>
          <button
            onClick={() => setShowPreviewModal(true)}
            className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-2 shadow-lg shadow-blue-200 active:bg-blue-700 active:scale-[0.98] transition-transform"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            Get Quote
          </button>
        </div>
      </div>

      {/* Saved Designs Modal */}
      {showSavedModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-t-2xl sm:rounded-xl shadow-xl w-full sm:max-w-lg max-h-[85vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom-10 sm:zoom-in-95 sm:duration-200">
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h2 className="text-base font-bold text-gray-800">Saved Designs</h2>
              <button 
                onClick={() => setShowSavedModal(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-200 rounded-full transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            
            {/* Save New Form */}
            <div className="p-4 border-b border-gray-100 bg-blue-50/50">
              <label className="block text-xs font-medium text-gray-700 mb-2">Save Current Design</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={designName}
                  onChange={(e) => setDesignName(e.target.value)}
                  placeholder="Design name..."
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                />
                <button
                  onClick={handleSaveDesign}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 active:scale-95 transition-all"
                >
                  Save
                </button>
              </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto p-2">
              {savedDesigns.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                  <svg className="w-10 h-10 mx-auto mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" /></svg>
                  <p className="text-xs">No saved designs</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {savedDesigns.map(design => (
                    <div 
                      key={design.id}
                      className="p-3 border border-gray-200 rounded-lg hover:border-blue-300 hover:bg-blue-50/50 transition-all group"
                    >
                      <div className="flex justify-between items-start mb-1.5">
                        <div>
                          <h4 className="text-xs font-semibold text-gray-800">{design.name}</h4>
                          <p className="text-[10px] text-gray-500">
                            {new Date(design.date).toLocaleDateString()} • ${design.previewPrice}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          <button
                            onClick={() => handleLoadDesign(design)}
                            className="p-1.5 text-blue-600 hover:bg-blue-100 rounded transition-colors"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                          </button>
                          <button
                            onClick={() => handleDeleteDesign(design.id)}
                            className="p-1.5 text-red-600 hover:bg-red-100 rounded transition-colors"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          </button>
                        </div>
                      </div>
                      <div className="flex gap-1.5 text-[9px] text-gray-400">
                        <span className="bg-gray-100 px-1.5 py-0.5 rounded">{design.config.dimensions.width}x{design.config.dimensions.height}</span>
                        <span className="bg-gray-100 px-1.5 py-0.5 rounded truncate max-w-[100px]">{selectedMaterial.name}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Preview & Export Modal */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h2 className="text-lg font-bold text-gray-800">Quotation Preview</h2>
              <button 
                onClick={() => setShowPreviewModal(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-200 rounded-full transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            
            <div className="p-4 sm:p-8 overflow-y-auto flex-1">
              <div className="border-2 border-dashed border-gray-200 rounded-lg p-4 sm:p-6 mb-6">
                <div className="flex justify-between items-center mb-4 sm:mb-6 border-b border-gray-100 pb-3 sm:pb-4">
                  <div>
                    <h3 className="text-lg sm:text-xl font-bold text-gray-900">Window & Door Quote</h3>
                    <p className="text-xs sm:text-sm text-gray-500">Ref #{Date.now().toString().slice(-6)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs sm:text-sm text-gray-500">Date</p>
                    <p className="text-sm font-medium text-gray-800">{new Date().toLocaleDateString()}</p>
                  </div>
                </div>

                <div className="space-y-3 sm:space-y-4 mb-6">
                  <div className="grid grid-cols-2 gap-3 sm:gap-4 text-xs sm:text-sm">
                    <div>
                      <p className="text-gray-500 text-[10px] sm:text-xs uppercase tracking-wider">Dimensions</p>
                      <p className="font-medium text-gray-800">{dimensions.width}mm (W) x {dimensions.height}mm (H)</p>
                    </div>
                    <div>
                      <p className="text-gray-500 text-[10px] sm:text-xs uppercase tracking-wider">Configuration</p>
                      <p className="font-medium text-gray-800">{panels.length} Panels ({panels.map(p => p.type).join(', ')})</p>
                    </div>
                    <div>
                      <p className="text-gray-500 text-[10px] sm:text-xs uppercase tracking-wider">Material</p>
                      <p className="font-medium text-gray-800">{selectedMaterial.name}</p>
                    </div>
                    <div>
                      <p className="text-gray-500 text-[10px] sm:text-xs uppercase tracking-wider">Glass</p>
                      <p className="font-medium text-gray-800">{selectedGlass.name}</p>
                    </div>
                  </div>
                </div>

                <table className="w-full text-xs sm:text-sm mb-6">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-2 font-medium text-gray-600">Item</th>
                      <th className="text-right py-2 font-medium text-gray-600">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-gray-50">
                      <td className="py-2 text-gray-700">Material</td>
                      <td className="text-right text-gray-800">${pricing.materialCost}</td>
                    </tr>
                    <tr className="border-b border-gray-50">
                      <td className="py-2 text-gray-700">Glass</td>
                      <td className="text-right text-gray-800">${pricing.glassCost}</td>
                    </tr>
                    <tr className="border-b border-gray-50">
                      <td className="py-2 text-gray-700">Hardware</td>
                      <td className="text-right text-gray-800">${pricing.panelsCost}</td>
                    </tr>
                    <tr className="bg-gray-50">
                      <td className="py-3 font-bold text-gray-900">Total</td>
                      <td className="text-right font-bold text-lg sm:text-xl text-blue-600">${pricing.total}</td>
                    </tr>
                  </tbody>
                </table>
                
                <p className="text-[10px] text-gray-400 text-center">
                  *Estimate only. Final price subject to site survey.
                </p>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-3">
                <button
                  onClick={() => setShowPreviewModal(false)}
                  className="w-full sm:w-auto px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium transition-colors text-sm"
                >
                  Close
                </button>
                <button
                  onClick={handleExportQuote}
                  className="w-full sm:w-auto px-4 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium transition-colors flex items-center justify-center gap-2 text-sm"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                  Download Quote
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default Dashboard;
