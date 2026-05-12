/**
 * User-friendly error message components
 * Provides consistent error UI with recovery suggestions
 */

import React from 'react';

export interface ErrorMessageProps {
  title?: string;
  message: string;
  suggestion?: string;
  onRetry?: () => void;
  type?: 'error' | 'warning' | 'info';
}

/**
 * Full-page error display component
 */
export function ErrorPage({
  title = 'Something went wrong',
  message,
  suggestion,
  onRetry
}: ErrorMessageProps) {
  const icon = {
    error: '⚠️',
    warning: '⚡',
    info: 'ℹ️'
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-b from-gray-900 via-gray-800 to-gray-900">
      <div className="text-center max-w-md px-6">
        <div className="text-6xl mb-6 animate-bounce">{icon.error}</div>
        <h1 className="text-white text-3xl font-bold mb-4">{title}</h1>
        <p className="text-gray-300 text-lg mb-4">{message}</p>
        
        {suggestion && (
          <div className="bg-blue-900 bg-opacity-30 border border-blue-700 rounded-lg p-4 mb-6">
            <p className="text-blue-200 text-sm">
              <span className="font-semibold">💡 Suggestion: </span>
              {suggestion}
            </p>
          </div>
        )}
        
        {onRetry && (
          <button
            onClick={onRetry}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-8 py-3 rounded-lg transition-colors shadow-lg hover:shadow-xl transform hover:scale-105"
          >
            Try Again
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Inline error message component
 */
export function ErrorInline({
  message,
  type = 'error',
  onRetry
}: ErrorMessageProps) {
  const styles = {
    error: 'bg-red-900 bg-opacity-30 border-red-700 text-red-200',
    warning: 'bg-yellow-900 bg-opacity-30 border-yellow-700 text-yellow-200',
    info: 'bg-blue-900 bg-opacity-30 border-blue-700 text-blue-200'
  };

  const icons = {
    error: '❌',
    warning: '⚠️',
    info: 'ℹ️'
  };

  return (
    <div className={`${styles[type]} border rounded-lg p-4 flex items-start justify-between`}>
      <div className="flex items-start space-x-3">
        <span className="text-xl">{icons[type]}</span>
        <p className="text-sm">{message}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="text-sm underline hover:no-underline ml-4 whitespace-nowrap"
        >
          Retry
        </button>
      )}
    </div>
  );
}

/**
 * Toast notification for errors
 */
export function ErrorToast({
  message,
  type = 'error',
  onDismiss
}: ErrorMessageProps & { onDismiss?: () => void }) {
  const styles = {
    error: 'bg-red-600',
    warning: 'bg-yellow-600',
    info: 'bg-blue-600'
  };

  const icons = {
    error: '❌',
    warning: '⚠️',
    info: 'ℹ️'
  };

  return (
    <div className="fixed top-8 right-8 z-50 animate-slide-in">
      <div className={`${styles[type]} text-white rounded-lg px-6 py-4 shadow-2xl max-w-md flex items-start justify-between space-x-4`}>
        <div className="flex items-start space-x-3">
          <span className="text-xl">{icons[type]}</span>
          <p className="text-sm">{message}</p>
        </div>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="text-white hover:text-gray-200 text-xl leading-none"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Error message helpers for common error scenarios
 */
export const ErrorMessages = {
  network: {
    title: 'Connection Error',
    message: 'Unable to connect to the server. Please check your internet connection.',
    suggestion: 'Make sure you have an active internet connection and try again.'
  },
  
  notFound: {
    title: 'Not Found',
    message: 'The requested resource could not be found.',
    suggestion: 'Please check the URL and try again.'
  },
  
  rateLimit: {
    title: 'Too Many Requests',
    message: 'You have made too many requests. Please wait a moment and try again.',
    suggestion: 'The service has rate limits to ensure quality for all users. Please try again in a few moments.'
  },
  
  serverError: {
    title: 'Server Error',
    message: 'The server encountered an error while processing your request.',
    suggestion: 'This is usually temporary. Please try again in a few moments.'
  },
  
  timeout: {
    title: 'Request Timeout',
    message: 'The request took too long to complete.',
    suggestion: 'The service may be experiencing high load. Please try again.'
  },
  
  unauthorized: {
    title: 'Unauthorized',
    message: 'You do not have permission to access this resource.',
    suggestion: 'Please check your credentials or contact support.'
  },
  
  validation: {
    title: 'Invalid Input',
    message: 'The provided data is invalid or incomplete.',
    suggestion: 'Please check your input and try again.'
  },
  
  unknown: {
    title: 'Unexpected Error',
    message: 'An unexpected error occurred.',
    suggestion: 'Please try again. If the problem persists, contact support.'
  }
};

/**
 * Helper function to get appropriate error message based on error type
 */
export function getErrorMessage(error: unknown): ErrorMessageProps {
  if (!error) return ErrorMessages.unknown;
  
  // Network errors
  if (error instanceof TypeError && error.message.includes('fetch')) {
    return ErrorMessages.network;
  }
  
  // Timeout errors
  if (error instanceof Error) {
    if (error.name === 'AbortError' || error.message?.includes('timeout')) {
      return ErrorMessages.timeout;
    }
  }
  
  // HTTP status codes
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = (error as { status: number }).status;
    switch (status) {
      case 404:
        return ErrorMessages.notFound;
      case 429:
        return ErrorMessages.rateLimit;
      case 401:
      case 403:
        return ErrorMessages.unauthorized;
      case 400:
        return ErrorMessages.validation;
      case 500:
      case 502:
      case 503:
      case 504:
        return ErrorMessages.serverError;
    }
  }
  
  // Default to unknown error
  const message = error instanceof Error ? error.message : ErrorMessages.unknown.message;
  return {
    ...ErrorMessages.unknown,
    message
  };
}

