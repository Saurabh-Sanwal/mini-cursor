console.log('Signup page loaded successfully!');
// Add your JavaScript for form submission and validation here

document.querySelector('.signup-form').addEventListener('submit', function(event) {
    event.preventDefault(); // Prevent default form submission
    
    const username = document.getElementById('username').value;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    if (username && email && password) {
        console.log('Form submitted successfully!');
        console.log('Username:', username);
        console.log('Email:', email);
        console.log('Password:', password);
        alert('Sign Up Successful! (Check console for details)');
        // Here you would typically send this data to a server
    } else {
        alert('Please fill in all fields.');
    }
});