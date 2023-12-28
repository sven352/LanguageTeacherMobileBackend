const jest = require('jest');
const { describe, it, expect } = require('@jest/globals');



const { loginUser } = require('../app/services/authService'); // Adjust the import path

describe('loginUser function', () => {
    it('should log in a user with valid credentials', async () => {
        // Mock the User model and its methods (e.g., findOne)
        const mockUser = {
            id: 1,
            username: 'Sven',
            email: 'sven.wallau@bluewin.ch',
            hashed_password: '$2b$12$YR60J9YDw8A7GAvbrTbWn.U//D2EKKrXVa56o6c8EkUIoKB1L8Cb6',
            role: 'admin',
        };
        const mockFindOne = jest.fn().mockResolvedValue(mockUser);

        // Mock the verifyPassword and generateToken functions
        const mockVerifyPassword = jest.fn().mockResolvedValue(true);
        const mockGenerateToken = jest.fn().mockReturnValue('mockedtoken');

        // Replace the actual functions with the mocks
        const originalUser = require('../models/User'); // Adjust the path to the User model
        jest.mock('../models/User', () => ({
            findOne: mockFindOne,
        }));
        jest.mock('../utils/hashUtil', () => ({
            verifyPassword: mockVerifyPassword,
            generateToken: mockGenerateToken,
        }));

        // Call the loginUser function
        const result = await loginUser({
            username: 'testuser',
            password: 'password', // Provide a valid password here
        });

        // Assertions
        expect(result.user.id).toBe(mockUser.id);
        expect(result.user.username).toBe(mockUser.username);
        expect(result.user.email).toBe(mockUser.email);
        expect(result.user.role).toBe(mockUser.role);
        expect(result.token).toBe('mockedtoken');

        // Verify that the mock functions were called with the correct arguments
        expect(mockFindOne).toHaveBeenCalledWith({ where: { username: 'testuser' } });
        expect(mockVerifyPassword).toHaveBeenCalledWith('password', mockUser.hashed_password);
        expect(mockGenerateToken).toHaveBeenCalledWith(mockUser);

        // Restore the original User model and hashUtil functions
        jest.unmock('../models/User');
        jest.unmock('../utils/hashUtil');
    });

    it('should throw an error for an invalid username', async () => {
        // Mock the User model to return null (user not found)
        const mockFindOne = jest.fn().mockResolvedValue(null);

        // Replace the actual findOne function with the mock
        const originalUser = require('../models/User'); // Adjust the path to the User model
        jest.mock('../models/User', () => ({
            findOne: mockFindOne,
        }));

        // Call the loginUser function with an invalid username
        try {
            await loginUser({
                username: 'nonexistentuser',
                password: 'password', // Provide any password here
            });
        } catch (error) {
            // Verify that an error was thrown with the correct message
            expect(error.message).toBe('User not found');
        }

        // Restore the original User model
        jest.unmock('../models/User');
    });

    it('should throw an error for an invalid password', async () => {
        // Mock the User model to return a user with an invalid password
        const mockUser = {
            id: 1,
            username: 'testuser',
            email: 'testuser@example.com',
            hashed_password: 'hashedpassword',
            role: 'user',
        };
        const mockFindOne = jest.fn().mockResolvedValue(mockUser);

        // Mock the verifyPassword function to return false (invalid password)
        const mockVerifyPassword = jest.fn().mockResolvedValue(false);

        // Replace the actual functions with the mocks
        const originalUser = require('../models/User'); // Adjust the path to the User model
        jest.mock('../models/User', () => ({
            findOne: mockFindOne,
        }));
        jest.mock('../utils/hashUtil', () => ({
            verifyPassword: mockVerifyPassword,
        }));

        // Call the loginUser function with an invalid password
        try {
            await loginUser({
                username: 'testuser',
                password: 'invalidpassword', // Provide an invalid password here
            });
        } catch (error) {
            // Verify that an error was thrown with the correct message
            expect(error.message).toBe('Invalid password');
        }

        // Restore the original User model and hashUtil function
        jest.unmock('../models/User');
        jest.unmock('../utils/hashUtil');
    });
});

