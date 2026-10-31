import React from 'react';

const Select = ({ label, id, error, options = [], className = '', style = {}, selectStyle: customSelectStyle = {}, ...props }) => {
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
    color: 'var(--text-main)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  };

  const baseSelectStyle = {
    width: '100%',
    maxWidth: '100%',
    minWidth: 0,
    boxSizing: 'border-box',
    padding: '0.75rem',
    borderRadius: 'var(--radius-sm)',
    border: `1px solid ${error ? 'var(--danger)' : 'var(--border)'}`,
    fontSize: '0.95rem',
    outline: 'none',
    transition: 'border-color 0.2s',
    backgroundColor: 'var(--surface)',
    cursor: 'pointer',
    color: 'var(--text-main)',
    textOverflow: 'ellipsis',
    ...customSelectStyle,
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
      <select 
        id={id}
        style={baseSelectStyle}
        onFocus={(e) => !error && (e.target.style.borderColor = 'var(--primary)')}
        onBlur={(e) => !error && (e.target.style.borderColor = 'var(--border)')}
        {...restProps} 
      >
        <option value="" disabled>Select an option</option>
        {options.map((opt, index) => {
          const value = opt && typeof opt === 'object' && opt.value !== undefined ? opt.value : opt;
          const label = opt && typeof opt === 'object' && opt.label !== undefined ? opt.label : opt;
          return (
            <option key={index} value={value}>
              {label}
            </option>
          );
        })}
      </select>
      {error && <span style={errorStyle}>{error}</span>}
    </div>
  );
};

export default Select;
