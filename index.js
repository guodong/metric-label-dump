/**
 * complete the following function, first query
 * http://192.168.3.25:19090/pms/api/v1/label/__name__/values to get all prometheus metrics, for each metric,
 * query its labels, for example, query labels of slib_links metric
 * http://192.168.3.25:19090/pms/api/v1/labels?match[]={__name__=~"slib_links"}
 * 
 * finally, generate an markdown output file to list all metric and it's labels
 * 
 */
async function index(baseUrl) {
  if (!baseUrl) {
    console.error('Please provide the Prometheus API base URL as an argument');
    console.error('Usage: node index.js http://prometheus-address');
    return;
  }

  // Ensure baseUrl doesn't end with '/', so we can properly append paths
  if (baseUrl.endsWith('/')) {
    baseUrl = baseUrl.slice(0, -1);
  }

  const { promisify } = require('util');
  const fs = require('fs');
  const writeFile = promisify(fs.writeFile);

  try {
    // Fetch all prometheus metric names
    console.log(`Fetching metric names from ${baseUrl}/api/v1/label/__name__/values...`);
    const metricsResponse = await fetch(`${baseUrl}/api/v1/label/__name__/values`);
    const metricsData = await metricsResponse.json();

    if (!metricsData || !metricsData.data) {
      throw new Error('Invalid metrics response');
    }

    const metrics = metricsData.data;
    console.log(`Found ${metrics.length} metrics`);

    // Prepare markdown content
    let markdownContent = `# Prometheus Metrics and Labels\n\n`;
    markdownContent += `API Base URL: ${baseUrl}\n\n`;
    
    // Fetch labels for all metrics with full concurrency
    console.log(`Processing all ${metrics.length} metrics concurrently...`);
    
    // Create promises for concurrent execution for all metrics
    const allPromises = metrics.map(async (metric) => {
      try {
        // Query labels for this specific metric
        const labelsResponse = await fetch(`${baseUrl}/api/v1/labels?match[]={__name__="${metric}"}`);
        const labelsData = await labelsResponse.json();
        
        let content = '';
        if (labelsData && labelsData.data) {
          content += `## ${metric}\n\n`;
          content += '- Labels:\n';
          
          for (const label of labelsData.data) {
            content += `  - \`${label}\`\n`;
          }
          
          content += '\n';
        } else {
          // If the specific metric query failed, add the metric without labels
          content += `## ${metric}\n\n`;
          content += '- Labels: None retrieved\n\n';
        }
        
        return content;
      } catch (error) {
        console.error(`Error fetching labels for metric ${metric}:`, error.message);
        // Return markdown content even if we couldn't fetch its labels
        return `## ${metric}\n\n- Labels: Error retrieving labels\n\n`;
      }
    });
    
    // Wait for all promises to resolve
    const allResults = await Promise.all(allPromises);
    markdownContent += allResults.join('');

    // Write the markdown content to a file
    await writeFile('prometheus-metrics.md', markdownContent);
    console.log('Successfully wrote prometheus metrics and labels to prometheus-metrics.md');
  } catch (error) {
    console.error('Error:', error.message);
  }
}

// Get the base URL from command line arguments
const baseUrl = process.argv[2];
index(baseUrl);