import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#1456C0',
        'primary-pressed': '#10449A',
        'on-primary': '#FFFFFF',
        'primary-container': '#E8F1FF',
        secondary: '#08766D',
        'secondary-container': '#E4F5F1',
        background: '#F6F8FC',
        surface: '#FFFFFF',
        text: '#13243B',
        'text-secondary': '#465B73',
        border: '#D5DFEC',
        'control-border': '#72839A',
        success: '#136B46',
        'success-container': '#E6F6ED',
        warning: '#855100',
        'warning-container': '#FFF2D5',
        error: '#B42335',
        'error-container': '#FDECEF',
        disabled: '#E5EAF1',
        'disabled-text': '#53647A',
        focus: '#1456C0',
      },
      borderRadius: {
        sm: '8px',
        md: '12px',
        lg: '16px',
        xl: '24px',
        pill: '999px',
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '12px',
        lg: '16px',
        xl: '24px',
        xxl: '32px',
      },
      fontFamily: {
        display: ['Inter', 'Noto Sans Telugu', 'Noto Sans Devanagari', 'sans-serif'],
        heading: ['Inter', 'Noto Sans Telugu', 'Noto Sans Devanagari', 'sans-serif'],
        section: ['Inter', 'Noto Sans Telugu', 'Noto Sans Devanagari', 'sans-serif'],
        body: ['Inter', 'Noto Sans Telugu', 'Noto Sans Devanagari', 'sans-serif'],
        label: ['Inter', 'Noto Sans Telugu', 'Noto Sans Devanagari', 'sans-serif'],
        caption: ['Inter', 'Noto Sans Telugu', 'Noto Sans Devanagari', 'sans-serif'],
        amount: ['Inter', 'Noto Sans Telugu', 'Noto Sans Devanagari', 'sans-serif'],
      },
      fontSize: {
        display: ['32px', { lineHeight: '40px', fontWeight: '700' }],
        heading: ['24px', { lineHeight: '32px', fontWeight: '700' }],
        section: ['20px', { lineHeight: '28px', fontWeight: '600' }],
        body: ['16px', { lineHeight: '24px', fontWeight: '400' }],
        label: ['14px', { lineHeight: '20px', fontWeight: '600' }],
        caption: ['12px', { lineHeight: '18px', fontWeight: '400' }],
        amount: ['28px', { lineHeight: '36px', fontWeight: '700' }],
      },
      transitionDuration: {
        quick: '150ms',
        standard: '220ms',
      },
    },
  },
  plugins: [forms],
};

