// مكون تحميل بسيط جداً بدون أي تبعيات خارجية
const UltraSimpleLoading = () => {
  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        backgroundColor: '#ffffff',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 99999,
        fontFamily: 'Arial, sans-serif'
      }}
    >
      <div
        style={{
          width: '50px',
          height: '50px',
          border: '5px solid #f3f3f3',
          borderTop: '5px solid #8b5cf6',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }}
      />
      <p
        style={{
          marginTop: '20px',
          color: '#666',
          fontSize: '16px',
          textAlign: 'center'
        }}
      >
        جاري تحميل محطات نور خوي...
      </p>
      <style>
        {`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}
      </style>
    </div>
  );
};

export default UltraSimpleLoading;
export { UltraSimpleLoading };
