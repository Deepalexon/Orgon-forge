import React from 'react';

// Переиспользуемый компонент для заголовков полей формы
export const FormFieldLabel = ({
                            htmlFor,
                            children,
                            color = '#876BB7'
                        }: {
    htmlFor: string;
    children: React.ReactNode;
    color?: string;
}) => (
    <label
        htmlFor={htmlFor}
        className="block font-medium mb-3 flex items-center text-gray-900 text-base"
    >
    <span
        className="w-1 h-4 rounded-full mr-3"
        style={{backgroundColor: color}}
    ></span>
        {children}
    </label>
);

// Переиспользуемый компонент для полей ввода
export const FormInput = ({
                       type = "text",
                       id,
                       value,
                       onChange,
                       onKeyDown,
                       placeholder,
                       maxLength,
                       min,
                       max,
                       hasError,
                       className = "",
                       readOnly = false
                   }: {
    type?: string;
    id: string;
    value: string | number;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
    placeholder?: string;
    maxLength?: number;
    min?: number;
    max?: number;
    hasError?: boolean;
    className?: string;
    readOnly?: boolean;
}) => (
    <input
        type={type}
        id={id}
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        readOnly={readOnly}
        min={min}
        max={max}
        className={`w-full px-4 py-3 border-2 rounded-lg focus:outline-none focus:border-[#f83c3c] bg-white transition-all text-gray-900 text-base ${
            hasError ? 'border-red-400 bg-red-50' : 'border-gray-300 hover:border-[#f83c3c]'
        } ${readOnly ? 'bg-gray-100 cursor-not-allowed' : ''} ${className}`}
        placeholder={placeholder}
        maxLength={maxLength}
    />
);

// Переиспользуемые компоненты кнопок
export const ButtonPrimary = ({
    children,
    onClick,
    disabled = false,
    loading = false,
    className = "",
    style = {}
}: {
    children: React.ReactNode;
    onClick: () => void;
    disabled?: boolean;
    loading?: boolean;
    className?: string;
    style?: React.CSSProperties;
}) => (
    <button
        onClick={onClick}
        disabled={disabled || loading}
        className={`flex-1 py-3 px-4 font-semibold focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
        style={{
            backgroundColor: '#f83c3c',
            color: '#ffffff',
            borderRadius: '8px',
            ...style
        }}
    >
        {loading ? 'Загрузка...' : children}
    </button>
);

export const ButtonSecondary = ({
    children,
    onClick,
    disabled = false,
    loading = false,
    className = "",
    style = {}
}: {
    children: React.ReactNode;
    onClick: () => void;
    disabled?: boolean;
    loading?: boolean;
    className?: string;
    style?: React.CSSProperties;
}) => (
    <button
        onClick={onClick}
        disabled={disabled || loading}
        className={`flex-1 py-3 px-4 font-medium focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
        style={{
            backgroundColor: '#876BB7',
            color: '#ffffff',
            borderRadius: '8px',
            ...style
        }}
    >
        {loading ? 'Загрузка...' : children}
    </button>
);

export const ButtonCancel = ({
    children,
    onClick,
    disabled = false,
    className = "",
    style = {}
}: {
    children: React.ReactNode;
    onClick: () => void;
    disabled?: boolean;
    className?: string;
    style?: React.CSSProperties;
}) => (
    <button
        onClick={onClick}
        disabled={disabled}
        className={`flex-1 py-3 px-4 border-2 border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
        style={style}
    >
        {children}
    </button>
);

// Компонент для группы кнопок
export const ButtonGroup = ({
    children,
    className = "flex gap-3"
}: {
    children: React.ReactNode;
    className?: string;
}) => (
    <div className={className}>
        {children}
    </div>
);
