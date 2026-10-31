import React from 'react';

const Input = ({ 
  label, 
  id, 
  error, 
  className = '', 
  style = {}, 
  inputStyle: customInputStyle = {}, 
  rightElement = null, 
  ...props 
}) => {
  const containerStyle = {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.4rem',
    marginBottom: '1rem',
    width: '100%',
    maxWidth: '100%',
    minWidth: 0,
    boxSizing: 'border-box',
    ...style
  };

  const labelStyle = {
    fontWeight: '500',
    fontSize: '0.9rem',
    color: 'var(--text-main)'
  };

  const baseInputStyle = {
    width: '100%',
    maxWidth: '100%',
    minWidth: 0,
    boxSizing: 'border-box',
    padding: '0.75rem',
    paddingRight: rightElement ? '2.5rem' : '0.75rem',
    borderRadius: 'var(--radius-sm)',
    border: `1px solid ${error ? 'var(--danger)' : 'var(--border)'}`,
    fontSize: '1rem',
    outline: 'none',
    transition: 'border-color 0.2s',
    backgroundColor: 'var(--surface)',
    color: 'var(--text-main)',
    ...customInputStyle,
    ...(props.style || {})
  };

  const errorStyle = {
    color: 'var(--danger)',
    fontSize: '0.8rem',
    marginTop: '0.2rem'
  };

  const { style: _discardedStyle, ...restProps } = props;

  return (
    <div style={containerStyle} className={className}>
      {label && <label htmlFor={id} style={labelStyle}>{label}</label>}
      <div style={{ position: 'relative', width: '100%', display: 'flex', alignItems: 'center' }}>
        <input 
          id={id}
          style={baseInputStyle}
          onFocus={(e) => !error && (e.target.style.borderColor = 'var(--primary)')}
          onBlur={(e) => !error && (e.target.style.borderColor = 'var(--border)')}
          {...restProps} 
        />
        {rightElement && (
          <div style={{
            position: 'absolute',
            right: '12px',
            top: '50%',
            transform: 'translateY(-50%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            lineHeight: 1
          }}>
            {rightElement}
          </div>
        )}
      </div>
      {error && <span style={errorStyle}>{error}</span>}
    </div>
  );
};

export default Input;
