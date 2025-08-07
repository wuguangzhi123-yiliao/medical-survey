# Survey Camera App

A modern web-based survey questionnaire application with integrated camera functionality that allows users to take photos directly within the web browser.

## Features

### 📋 Survey Functionality
- **Multiple Question Types**: Text input, multiple choice, rating scales, and photo capture
- **Section-based Navigation**: Organize surveys into logical sections with progress tracking
- **Form Validation**: Comprehensive client-side validation with real-time feedback
- **Auto-save**: Automatic draft saving to localStorage to prevent data loss
- **Responsive Design**: Works seamlessly on desktop, tablet, and mobile devices

### 📸 Camera Integration
- **Live Camera Preview**: Real-time camera feed with device camera access
- **Photo Capture**: High-quality photo capture using browser's native camera API
- **Multiple Camera Support**: Switch between front and rear cameras on mobile devices
- **Photo Management**: Preview, retake, and manage captured photos
- **File Upload**: Alternative photo upload from device gallery
- **Photo Validation**: File type and size validation for uploaded images

### 🎨 User Experience
- **Modern UI**: Clean, intuitive interface built with Tailwind CSS
- **Progress Tracking**: Visual progress indicators and section navigation
- **Error Handling**: Graceful error handling with user-friendly messages
- **Accessibility**: WCAG compliant with proper ARIA labels and keyboard navigation
- **Performance**: Optimized for fast loading and smooth interactions

## Technology Stack

- **Frontend**: React 18 + TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **Form Management**: React Hook Form + Zod validation
- **Icons**: Lucide React
- **Camera API**: MediaDevices.getUserMedia()

## Getting Started

### Prerequisites

- Node.js 16+ and npm/yarn
- Modern web browser with camera support
- HTTPS connection (required for camera access)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd survey-camera-app
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start development server**
   ```bash
   npm run dev
   ```

4. **Open in browser**
   Navigate to `http://localhost:3000` (or the URL shown in terminal)

### Building for Production

```bash
npm run build
npm run preview
```

## Usage

### Creating a Survey

1. **Define Survey Structure**: Edit `src/data/sampleSurvey.ts` or create a new survey configuration
2. **Configure Questions**: Add questions with appropriate types and validation rules
3. **Set Photo Requirements**: Enable photo attachments for specific questions
4. **Test Functionality**: Use the built-in validation and preview features

### Question Types

#### Text Questions
```typescript
{
  type: 'text',
  title: 'Question Title',
  required: true,
  allowPhotos: true,
  multiline: false,
  maxLength: 500,
  placeholder: 'Enter your answer...'
}
```

#### Multiple Choice Questions
```typescript
{
  type: 'multiple-choice',
  title: 'Question Title',
  required: true,
  allowPhotos: false,
  allowMultiple: true,
  options: [
    { id: 'opt1', label: 'Option 1', value: 'option1' },
    { id: 'opt2', label: 'Option 2', value: 'option2' }
  ]
}
```

#### Rating Questions
```typescript
{
  type: 'rating',
  title: 'Question Title',
  required: true,
  allowPhotos: false,
  scale: {
    min: 1,
    max: 5,
    step: 1,
    labels: { min: 'Poor', max: 'Excellent' }
  }
}
```

#### Photo Questions
```typescript
{
  type: 'photo',
  title: 'Question Title',
  required: true,
  allowPhotos: true,
  maxPhotos: 5,
  instructions: 'Take clear photos...'
}
```

### Camera Permissions

The application requires camera permissions to function properly:

1. **First Visit**: Browser will prompt for camera access
2. **Permission Denied**: Users can manually enable in browser settings
3. **HTTPS Required**: Camera access only works over HTTPS in production

### Data Export

- **Auto-save**: Progress automatically saved to localStorage
- **Export Function**: Download survey data as JSON file
- **Photo Handling**: Photos stored as base64 data URLs

## Browser Support

- **Chrome**: 53+ (recommended)
- **Firefox**: 36+
- **Safari**: 11+
- **Edge**: 12+
- **Mobile**: iOS Safari 11+, Chrome Mobile 53+

## Security & Privacy

- **Local Storage**: Data stored locally until submission
- **No Server Required**: Fully client-side application
- **Photo Privacy**: Photos processed locally, not uploaded until submission
- **HTTPS Only**: Camera access requires secure connection

## Development

### Project Structure

```
src/
├── components/
│   ├── camera/          # Camera and photo components
│   ├── survey/          # Survey form components
│   └── ui/              # Reusable UI components
├── hooks/               # Custom React hooks
├── types/               # TypeScript type definitions
├── utils/               # Utility functions
├── data/                # Sample survey data
└── styles/              # Global styles
```

### Key Components

- **SurveyForm**: Main survey orchestrator
- **CameraCapture**: Camera interface and photo capture
- **QuestionRenderer**: Dynamic question type rendering
- **PhotoGallery**: Photo management and preview

### Custom Hooks

- **useCamera**: Camera access and photo capture logic
- **Form validation**: Real-time validation with Zod schemas

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and questions:
- Check the browser console for error messages
- Ensure HTTPS is enabled for camera access
- Verify browser compatibility
- Check camera permissions in browser settings
