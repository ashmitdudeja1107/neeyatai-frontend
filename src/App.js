import React, { useState, useRef, useEffect } from 'react';
import { Play, Square, Download, AlertCircle, CheckCircle, Clock, Code, Terminal, RefreshCw, Copy, Trash2 } from 'lucide-react';

const API_BASE_URL = 'http://localhost:8000';

const RecursiveAIExecutor = () => {
  const [prompt, setPrompt] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionResult, setExecutionResult] = useState(null);
  const [executionLog, setExecutionLog] = useState('');
  const [status, setStatus] = useState('idle');
  const [sessionId, setSessionId] = useState('');
  const [executionHistory, setExecutionHistory] = useState([]);
  const [currentAttempt, setCurrentAttempt] = useState(0);
  const [totalTime, setTotalTime] = useState(0);
  
  const logRef = useRef(null);

  // Auto-scroll logs
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [executionLog]);

  // Generate new session ID
  useEffect(() => {
    setSessionId(`session_${Date.now()}`);
  }, []);

  const addLog = (message, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString();
    const prefix = type === 'error' ? '❌' : type === 'success' ? '✅' : type === 'warning' ? '⚠️' : 'ℹ️';
    setExecutionLog(prev => prev + `[${timestamp}] ${prefix} ${message}\n`);
  };

  const executePrompt = async () => {
    if (!prompt.trim()) {
      addLog('Please enter a prompt', 'error');
      return;
    }
    
    setIsExecuting(true);
    setStatus('running');
    setExecutionResult(null);
    setExecutionLog('');
    setCurrentAttempt(0);
    setTotalTime(0);

    addLog('🚀 Starting AI code generation and execution...');

    try {
      const requestBody = {
        prompt: prompt.trim(),
        session_id: sessionId,
        previous_code: null
      };

      addLog(`Sending request to ${API_BASE_URL}/execute`);
      addLog(`Session ID: ${sessionId}`);

      const response = await fetch(`${API_BASE_URL}/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      addLog(`Response status: ${response.status}`);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const result = await response.json();
      setExecutionResult(result);
      
      addLog(`Execution completed with status: ${result.status}`);
      addLog(`Total attempts: ${result.total_attempts || result.attempts?.length || 0}`);
      addLog(`Total execution time: ${result.total_execution_time?.toFixed(3) || 0}s`);

      if (result.success) {
        setStatus('success');
        addLog('🎉 Code execution successful!', 'success');
        
        // Add to history
        addToHistory({
          prompt,
          code: result.final_code,
          attempts: result.total_attempts || result.attempts?.length || 0,
          success: true,
          executionTime: result.total_execution_time || 0
        });
      } else {
        setStatus('error');
        addLog(`❌ Execution failed: ${result.error_message || 'Unknown error'}`, 'error');
      }

      // Log each attempt
      if (result.attempts && result.attempts.length > 0) {
        addLog('\n📋 Execution attempts:');
        result.attempts.forEach((attempt, index) => {
          addLog(`\nAttempt ${attempt.attempt_number}:`);
          addLog(`  Exit code: ${attempt.exit_code}`);
          addLog(`  Execution time: ${attempt.execution_time?.toFixed(3) || 0}s`);
          
          if (attempt.stdout && attempt.stdout.trim()) {
            addLog(`  Output: ${attempt.stdout.trim()}`);
          }
          
          if (attempt.stderr && attempt.stderr.trim()) {
            addLog(`  Error: ${attempt.stderr.trim()}`, 'error');
          }
        });
      }

      setCurrentAttempt(result.total_attempts || result.attempts?.length || 0);
      setTotalTime(result.total_execution_time || 0);

    } catch (error) {
      console.error('Execution error:', error);
      addLog(`Connection error: ${error.message}`, 'error');
      setStatus('error');
      
      if (error.message.includes('Failed to fetch')) {
        addLog('Make sure the backend server is running on http://localhost:8000', 'warning');
      }
    } finally {
      setIsExecuting(false);
    }
  };

  const addToHistory = (result) => {
    const historyItem = {
      id: Date.now(),
      prompt,
      code: result.code,
      attempts: result.attempts,
      timestamp: new Date().toLocaleString(),
      status: result.success ? 'success' : 'error',
      executionTime: result.executionTime
    };
    setExecutionHistory(prev => [historyItem, ...prev.slice(0, 9)]);
  };

  const stopExecution = () => {
    setIsExecuting(false);
    setStatus('idle');
    addLog('⏹️ Execution stopped by user', 'warning');
  };

  const exportResults = () => {
    if (!executionResult) {
      addLog('No results to export', 'warning');
      return;
    }

    const exportData = {
      prompt,
      session_id: sessionId,
      execution_result: executionResult,
      execution_log: executionLog,
      timestamp: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-execution-${sessionId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    
    addLog('Results exported successfully', 'success');
  };

  const copyCode = () => {
    if (executionResult?.final_code) {
      navigator.clipboard.writeText(executionResult.final_code);
      addLog('Code copied to clipboard', 'success');
    }
  };

  const clearLogs = () => {
    setExecutionLog('');
    addLog('Logs cleared');
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'running':
        return <RefreshCw className="h-5 w-5 animate-spin text-blue-500" />;
      case 'success':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'error':
        return <AlertCircle className="h-5 w-5 text-red-500" />;
      default:
        return <Clock className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case 'running': return 'text-blue-400';
      case 'success': return 'text-green-400';
      case 'error': return 'text-red-400';
      default: return 'text-gray-400';
    }
  };

  const examplePrompts = [
    "Create a function to calculate factorial of a number and test it with input 5",
    "Generate fibonacci sequence up to 10 numbers and print them",
    "Find all prime numbers up to 50 and display them",
    "Create a bubble sort algorithm and sort the list [64, 34, 25, 12, 22, 11, 90]",
    "Build a simple calculator that can add, subtract, multiply and divide two numbers"
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div className="container mx-auto px-3 py-4 md:px-4 md:py-8 max-w-7xl">
        {/* Header */}
        <div className="text-center mb-6 md:mb-8">
          <h1 className="text-2xl md:text-4xl font-bold text-white mb-2">
            Recursive AI Code Executor
          </h1>
          <p className="text-slate-300 mb-4 text-sm md:text-base px-4">
            Generate, execute, and refine Python code using AI with smart error handling
          </p>
          <div className="inline-flex items-center bg-slate-800/50 rounded-lg px-3 py-1 text-xs md:text-sm">
            <div className="w-2 h-2 bg-green-400 rounded-full mr-2"></div>
            <span className="text-slate-300">Backend: {API_BASE_URL}</span>
          </div>
        </div>

        <div className="flex flex-col xl:grid xl:grid-cols-3 gap-4 md:gap-6">
          {/* Input Panel - Full width on mobile, left column on desktop */}
          <div className="xl:col-span-1 space-y-4 md:space-y-6">
            <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 md:p-6 border border-white/20">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                <Code className="h-5 w-5 mr-2" />
                Prompt Input
              </h3>
              
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe what you want the code to do in detail..."
                className="w-full h-32 md:h-40 bg-slate-800 text-white rounded-lg p-3 border border-slate-600 focus:border-blue-400 focus:outline-none resize-none text-sm md:text-base"
                disabled={isExecuting}
              />
              
              <div className="flex gap-2 mt-4">
                {!isExecuting ? (
                  <button
                    onClick={executePrompt}
                    disabled={!prompt.trim()}
                    className="flex-1 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white px-4 py-2 rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center text-sm md:text-base"
                  >
                    <Play className="h-4 w-4 mr-2" />
                    Execute
                  </button>
                ) : (
                  <button
                    onClick={stopExecution}
                    className="flex-1 bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg font-medium transition-all duration-200 flex items-center justify-center text-sm md:text-base"
                  >
                    <Square className="h-4 w-4 mr-2" />
                    Stop
                  </button>
                )}
                
                <button
                  onClick={exportResults}
                  disabled={!executionResult}
                  className="bg-slate-600 hover:bg-slate-700 text-white px-4 py-2 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                  title="Export Results"
                >
                  <Download className="h-4 w-4" />
                </button>
              </div>

              {/* Example Prompts - Collapsible on mobile */}
              <div className="mt-4">
                <p className="text-sm text-slate-300 mb-2">Example prompts:</p>
                <div className="space-y-1 max-h-32 md:max-h-none overflow-y-auto">
                  {examplePrompts.map((example, idx) => (
                    <button
                      key={idx}
                      onClick={() => setPrompt(example)}
                      className="w-full text-left text-xs bg-slate-700 hover:bg-slate-600 text-slate-200 px-2 py-2 rounded transition-colors break-words hyphens-auto"
                      disabled={isExecuting}
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Status Panel */}
            <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 md:p-6 border border-white/20">
              <h3 className="text-lg font-semibold text-white mb-4">Execution Status</h3>
              
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 text-sm">Status:</span>
                  <div className="flex items-center">
                    {getStatusIcon()}
                    <span className={`ml-2 capitalize font-medium text-sm ${getStatusColor()}`}>{status}</span>
                  </div>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 text-sm">Attempts:</span>
                  <span className="text-white font-mono text-sm">{currentAttempt}/5</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 text-sm">Total Time:</span>
                  <span className="text-white font-mono text-sm">{totalTime.toFixed(3)}s</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 text-sm">Session:</span>
                  <span className="text-white font-mono text-xs truncate ml-2 max-w-20" title={sessionId}>
                    {sessionId.slice(-8)}
                  </span>
                </div>
              </div>

              {executionResult && (
                <div className="mt-4 pt-4 border-t border-slate-600">
                  <div className="text-xs text-slate-400 space-y-1">
                    <div>Final Status: <span className={executionResult.success ? 'text-green-400' : 'text-red-400'}>
                      {executionResult.success ? 'SUCCESS' : 'FAILED'}
                    </span></div>
                    {executionResult.error_message && (
                      <div className="text-red-400 break-words">
                        Error: {executionResult.error_message.slice(0, 50)}...
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Output Panel - Full width on mobile, right columns on desktop */}
          <div className="xl:col-span-2 space-y-4 md:space-y-6">
            {/* Generated Code */}
            <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 md:p-6 border border-white/20">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white flex items-center">
                  <Code className="h-5 w-5 mr-2" />
                  Generated Code
                </h3>
                {executionResult?.final_code && (
                  <button
                    onClick={copyCode}
                    className="text-slate-400 hover:text-white transition-colors p-1"
                    title="Copy code"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                )}
              </div>
              
              <div className="bg-slate-800 rounded-lg p-3 md:p-4 font-mono text-xs md:text-sm overflow-auto max-h-60 md:max-h-80">
                {executionResult?.final_code ? (
                  <pre className="text-green-400 whitespace-pre-wrap break-words">{executionResult.final_code}</pre>
                ) : (
                  <div className="text-slate-500 italic">
                    Generated code will appear here after execution...
                  </div>
                )}
              </div>
            </div>

            {/* Execution Log */}
            <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 md:p-6 border border-white/20">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white flex items-center">
                  <Terminal className="h-5 w-5 mr-2" />
                  Execution Log
                </h3>
                <button
                  onClick={clearLogs}
                  className="text-slate-400 hover:text-white transition-colors p-1"
                  title="Clear logs"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              
              <div 
                ref={logRef}
                className="bg-slate-900 rounded-lg p-3 md:p-4 font-mono text-xs md:text-sm overflow-auto h-48 md:h-64 border border-slate-700"
              >
                {executionLog ? (
                  <pre className="text-slate-300 whitespace-pre-wrap break-words">{executionLog}</pre>
                ) : (
                  <div className="text-slate-500 italic">
                    Execution logs will appear here...
                  </div>
                )}
              </div>
            </div>

            {/* Execution Results Summary */}
            {executionResult && (
              <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 md:p-6 border border-white/20">
                <h3 className="text-lg font-semibold text-white mb-4">Execution Summary</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-slate-400">Session ID:</span>
                    <div className="text-white font-mono text-xs break-all">{executionResult.session_id}</div>
                  </div>
                  <div>
                    <span className="text-slate-400">Status:</span>
                    <div className={`font-medium ${executionResult.success ? 'text-green-400' : 'text-red-400'}`}>
                      {executionResult.status.toUpperCase()}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400">Total Attempts:</span>
                    <div className="text-white">{executionResult.total_attempts || executionResult.attempts?.length || 0}</div>
                  </div>
                  <div>
                    <span className="text-slate-400">Execution Time:</span>
                    <div className="text-white">{(executionResult.total_execution_time || 0).toFixed(3)}s</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Execution History */}
        {executionHistory.length > 0 && (
          <div className="mt-6 md:mt-8 bg-white/10 backdrop-blur-md rounded-xl p-4 md:p-6 border border-white/20">
            <h3 className="text-lg font-semibold text-white mb-4">Recent Executions</h3>
            <div className="grid gap-3">
              {executionHistory.map((item) => (
                <div key={item.id} className="bg-slate-800/50 rounded-lg p-3 border border-slate-600">
                  <div className="flex justify-between items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-sm font-medium break-words line-clamp-2">{item.prompt}</p>
                      <p className="text-slate-400 text-xs mt-1 break-words">
                        {item.timestamp} • {item.attempts} attempts • {item.executionTime?.toFixed(3)}s
                      </p>
                    </div>
                    <div className="flex-shrink-0">
                      {item.status === 'success' ? (
                        <CheckCircle className="h-4 w-4 text-green-500" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-red-500" />
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RecursiveAIExecutor;