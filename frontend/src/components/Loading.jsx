function Loading({ text = "Preparing your journey..." }) {
  return (
    <div className="loading-screen">
      
      <div className="loading-logo">
        V
      </div>

      <div className="loading-content">
        
        <div className="loading-spinner"></div>

        <p>{text}</p>

      </div>

    </div>
  );
}

export default Loading;