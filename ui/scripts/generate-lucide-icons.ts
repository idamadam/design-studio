import fs from 'fs/promises';
import path from 'path';

async function generateLucideIcons() {
  const iconsDir = path.join(__dirname, '../node_modules/lucide-react/dist/esm/icons');
  const outputFile = path.join(__dirname, '../public/lucide-icons-bundle.js');
  
  console.log('Generating lucide icons bundle...');
  
  // Read all icon files
  const files = await fs.readdir(iconsDir);
  const iconFiles = files.filter(f => f.endsWith('.js') && f !== 'index.js');
  
  console.log(`Found ${iconFiles.length} icon files`);
  
  const iconData: Record<string, any> = {};
  
  for (const file of iconFiles) {
    const iconName = file.replace('.js', '');
    const filePath = path.join(iconsDir, file);
    const content = await fs.readFile(filePath, 'utf-8');
    
    // Extract the __iconNode data using regex
    const iconNodeMatch = content.match(/const __iconNode = (\[[\s\S]*?\]);/);
    
    if (iconNodeMatch) {
      try {
        // Parse the icon data
        // Replace key: "..." with "key": "..." for valid JSON
        const jsonString = iconNodeMatch[1]
          .replace(/(\w+):\s*"/g, '"$1": "')
          .replace(/(\w+):\s*{/g, '"$1": {');
        
        const iconArray = JSON.parse(jsonString);
        iconData[iconName] = iconArray;
      } catch (e) {
        console.error(`Failed to parse icon ${iconName}:`, e);
      }
    }
  }
  
  console.log(`Successfully parsed ${Object.keys(iconData).length} icons`);
  
  // Generate the output JavaScript file
  const output = `// Auto-generated lucide icons bundle
// Generated from lucide-react v0.525.0
// Total icons: ${Object.keys(iconData).length}

window.LucideIconsData = ${JSON.stringify(iconData, null, 2)};

// Helper function to create icon components
window.createLucideIcon = function(name, iconNode) {
  return function LucideIcon(props) {
    const { size = 24, color = 'currentColor', strokeWidth = 2, ...rest } = props;
    
    const svgProps = {
      xmlns: 'http://www.w3.org/2000/svg',
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: color,
      strokeWidth: strokeWidth,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      ...rest
    };
    
    const children = iconNode.map((node, index) => {
      const [type, attrs] = node;
      return window.React.createElement(type, { ...attrs, key: attrs.key || index });
    });
    
    return window.React.createElement('svg', svgProps, children);
  };
};
`;
  
  // Write the output file
  await fs.writeFile(outputFile, output);
  console.log(`Generated ${outputFile}`);
  
  // Also generate a TypeScript declaration file for better IDE support
  const iconNames = Object.keys(iconData);
  const exports = iconNames.map(name => {
    const pascalCase = name.split('-').map(part => 
      part.charAt(0).toUpperCase() + part.slice(1)
    ).join('');
    return pascalCase;
  }).join(' | ');
  
  const declaration = `// Auto-generated TypeScript declarations for lucide icons
export type LucideIconName = ${iconNames.map(n => `'${n}'`).join(' | ')};
export type LucideIconComponent = ${exports};
`;
  
  await fs.writeFile(outputFile.replace('.js', '.d.ts'), declaration);
  console.log('Generated TypeScript declarations');
}

// Run the generation
generateLucideIcons().catch(console.error);